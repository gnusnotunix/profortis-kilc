"""grade_or_year as text

Revision ID: c3a1f0d2e8b4
Revises: 4576035108d7
Create Date: 2026-12-11 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'c3a1f0d2e8b4'
down_revision: Union[str, Sequence[str], None] = '4576035108d7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column('student_profiles', 'grade_or_year', type_=sa.String(32),
        existing_type=sa.SmallInteger(), existing_nullable=False,
        postgresql_using='grade_or_year::text')


def downgrade() -> None:
    op.alter_column('student_profiles', 'grade_or_year', type_=sa.SmallInteger(),
        existing_type=sa.String(32), existing_nullable=False,
        postgresql_using="COALESCE(NULLIF(regexp_replace(grade_or_year, '\\D', '', 'g'), ''), '0')::smallint")
