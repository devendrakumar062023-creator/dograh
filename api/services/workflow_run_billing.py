"""Workflow-run billing hooks.

Dograh does not rate or deduct credits locally. MPS owns credit accounting.
For hosted deployments, Dograh reports completed platform usage to MPS.
When a server-minted MPS correlation id exists, MPS uses model-service usage
as the canonical duration. Otherwise Dograh reports the completed run duration.
"""

from typing import Any

from loguru import logger

from api.constants import DEPLOYMENT_MODE
from api.db import db_client
from api.services.managed_model_services import get_mps_correlation_id
from api.services.mps_service_key_client import mps_service_key_client


def _workflow_run_organization_id(workflow_run) -> int | None:
    workflow = getattr(workflow_run, "workflow", None)
    return getattr(workflow, "organization_id", None)


def _duration_seconds_from_usage_info(workflow_run) -> float | None:
    usage_info: dict[str, Any] = getattr(workflow_run, "usage_info", None) or {}
    duration = usage_info.get("call_duration_seconds")
    try:
        duration_seconds = float(duration)
    except (TypeError, ValueError):
        return None

    return duration_seconds if duration_seconds > 0 else None


async def _organization_uses_mps_billing_v2(organization_id: int) -> bool:
    account = await mps_service_key_client.get_billing_account_status(
        organization_id=organization_id
    )
    return bool(account and account.get("billing_mode") == "v2")


def _is_usage_not_ready_error(exc: Exception) -> bool:
    response = getattr(exc, "response", None)
    if getattr(response, "status_code", None) != 409:
        return False
    return "usage_not_ready" in (getattr(response, "text", "") or "")


async def report_workflow_run_platform_usage(workflow_run) -> None:
    """Report hosted platform usage for a completed workflow run to MPS."""
    if not getattr(workflow_run, "is_completed", False):
        logger.warning(
            "Workflow run is not completed in report_workflow_run_platform_usage"
        )
        return

    organization_id = _workflow_run_organization_id(workflow_run)
    if organization_id is None:
        logger.warning(
            "Skipping platform usage report for workflow run {}: no organization_id",
            workflow_run.id,
        )
        return

    # Handle custom platform charges
    try:
        organization = await db_client.get_organization_by_id(organization_id)
        if organization and organization.platform_charge_per_call_credits > 0:
            import math
            call_duration_secs = _duration_seconds_from_usage_info(workflow_run) or 0
            minutes = math.ceil(call_duration_secs / 60.0) if call_duration_secs > 0 else 1
            total_charge = organization.platform_charge_per_call_credits * minutes

            if total_charge > 0:
                creator_provider_id = None
                if DEPLOYMENT_MODE == "oss":
                    # Need the creator's provider ID for OSS mode
                    workflow = await db_client.get_workflow_by_id(workflow_run.workflow_id)
                    user = await db_client.get_user_by_id(workflow.user_id) if workflow else None
                    if user:
                        creator_provider_id = user.provider_id
                        
                await mps_service_key_client.admin_deduct_credits(
                    amount=total_charge,
                    organization_id=organization_id if DEPLOYMENT_MODE != "oss" else None,
                    created_by=creator_provider_id,
                    description=f"Platform markup for call {workflow_run.id} ({minutes} mins)"
                )
                logger.info("Deducted platform markup of {} for run {} ({} mins)", total_charge, workflow_run.id, minutes)
    except Exception as e:
        logger.error("Failed to deduct platform charge for run {}: {}", workflow_run.id, e)

    if DEPLOYMENT_MODE == "oss":
        return

    correlation_id = get_mps_correlation_id(
        getattr(workflow_run, "initial_context", None)
    )
    duration_seconds = (
        None if correlation_id else _duration_seconds_from_usage_info(workflow_run)
    )
    if not correlation_id and duration_seconds is None:
        logger.warning(
            "Skipping platform usage report for workflow run {}: no billable duration",
            workflow_run.id,
        )
        return

    try:
        if not await _organization_uses_mps_billing_v2(organization_id):
            logger.debug(
                "Not reporting platform usage since org not using mps billing v2"
            )
            return

        result = await mps_service_key_client.report_platform_usage(
            organization_id=organization_id,
            correlation_id=correlation_id,
            duration_seconds=duration_seconds,
            workflow_run_id=workflow_run.id,
            metadata={
                "source": "workflow_run_completion",
                "workflow_id": getattr(workflow_run, "workflow_id", None),
                "duration_source": (
                    "mps_correlation" if correlation_id else "dograh_usage_info"
                ),
            },
        )
        logger.info(
            "Reported platform usage for workflow run {} to MPS: {}",
            workflow_run.id,
            result,
        )
    except Exception as e:
        if _is_usage_not_ready_error(e):
            # A run can start and receive an MPS correlation id, then fail or end
            # before billable STT usage is recorded. MPS returns usage_not_ready
            # for that no-platform-fee path, so keep it out of error alerts.
            logger.warning(
                "Failed to report platform usage for workflow run {}: {}",
                workflow_run.id,
                e,
            )
        else:
            logger.error(
                "Failed to report platform usage for workflow run {}: {}",
                workflow_run.id,
                e,
            )


async def report_completed_workflow_run_platform_usage(workflow_run_id: int) -> None:
    """Load a completed workflow run and report platform usage to MPS."""
    workflow_run = await db_client.get_workflow_run_by_id(workflow_run_id)
    if not workflow_run:
        logger.warning(
            "Skipping platform usage report: workflow run {} not found",
            workflow_run_id,
        )
        return

    await report_workflow_run_platform_usage(workflow_run)
