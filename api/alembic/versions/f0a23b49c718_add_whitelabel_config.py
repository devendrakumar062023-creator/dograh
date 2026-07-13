"""add_whitelabel_config

Revision ID: f0a23b49c718
Revises: ee3d02629688
Create Date: 2026-07-11 00:45:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = 'f0a23b49c718'
down_revision = 'ee3d02629688'
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.create_table('whitelabel_configs',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('domain', sa.String(), nullable=False),
        sa.Column('application_name', sa.String(), nullable=False, server_default='TechFree'),
        sa.Column('logo_url', sa.String(), nullable=True),
        sa.Column('favicon_url', sa.String(), nullable=True),
        sa.Column('sidebar_preference', sa.String(), nullable=False, server_default='both'),
        sa.Column('color_theme', sa.String(), nullable=False, server_default='default'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_whitelabel_configs_domain'), 'whitelabel_configs', ['domain'], unique=True)
    op.create_index(op.f('ix_whitelabel_configs_id'), 'whitelabel_configs', ['id'], unique=False)

def downgrade() -> None:
    op.drop_index(op.f('ix_whitelabel_configs_id'), table_name='whitelabel_configs')
    op.drop_index(op.f('ix_whitelabel_configs_domain'), table_name='whitelabel_configs')
    op.drop_table('whitelabel_configs')
