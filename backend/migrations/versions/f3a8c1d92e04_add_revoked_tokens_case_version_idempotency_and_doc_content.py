"""add revoked_tokens, case version/idempotency_key, and document file_content

Revision ID: f3a8c1d92e04
Revises: 41e2fffe8f73
Create Date: 2026-12-30 14:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "f3a8c1d92e04"
down_revision: Union[str, Sequence[str], None] = "41e2fffe8f73"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "revoked_tokens",
        sa.Column("jti", sa.String(length=64), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("jti"),
    )
    op.create_index("ix_revoked_tokens_user_id", "revoked_tokens", ["user_id"], unique=False)
    op.create_index("ix_revoked_tokens_expires_at", "revoked_tokens", ["expires_at"], unique=False)

    op.add_column(
        "cases",
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
    )
    op.add_column(
        "cases",
        sa.Column("idempotency_key", sa.String(length=128), nullable=True),
    )
    op.create_index("ix_cases_idempotency_key", "cases", ["idempotency_key"], unique=False)

    op.add_column(
        "documents",
        sa.Column("file_content", sa.LargeBinary(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("documents", "file_content")
    op.drop_index("ix_cases_idempotency_key", table_name="cases")
    op.drop_column("cases", "idempotency_key")
    op.drop_column("cases", "version")
    op.drop_index("ix_revoked_tokens_expires_at", table_name="revoked_tokens")
    op.drop_index("ix_revoked_tokens_user_id", table_name="revoked_tokens")
    op.drop_table("revoked_tokens")
