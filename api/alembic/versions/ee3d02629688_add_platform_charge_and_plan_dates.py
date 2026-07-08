"""add_platform_charge_and_plan_dates

Revision ID: ee3d02629688
Revises: d91234567890
Create Date: 2026-07-08 00:50:28.312732

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ee3d02629688'
down_revision: Union[str, None] = 'd91234567890'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('organizations', sa.Column('platform_charge_per_call_credits', sa.Float(), nullable=False, server_default='0.0'))
    op.add_column('organizations', sa.Column('plan_expiry_date', sa.DateTime(timezone=True), nullable=True))
    op.add_column('organizations', sa.Column('plan_renew_date', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column('organizations', 'plan_renew_date')
    op.drop_column('organizations', 'plan_expiry_date')
    op.drop_column('organizations', 'platform_charge_per_call_credits')
