from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import select

from ..deps import CurrentUser, SessionDep
from ..models import Issue
from ..schemas import IssueIn, IssueOut, Page, PageQuery
from ..middleware.services import get_participant_lesson, paginate

router = APIRouter(prefix="/me/issues", tags=["issues"])


def issue_out(issue: Issue) -> IssueOut:
    return IssueOut(id=issue.id, category=issue.category, description=issue.description,
        lesson_id=issue.lesson_id, status=issue.status, created_at=issue.created_at)

@router.post("", response_model=IssueOut, status_code=201)
async def create_issue(data: IssueIn, user: CurrentUser, session: SessionDep):
    subject_id = None
    if data.lesson_id:
        lesson = await get_participant_lesson(session, data.lesson_id, user, lock=True)
        subject_id = lesson.expert_id if user.id == lesson.student_id else lesson.student_id
    issue = Issue(reporter_id=user.id, category=data.category, description=data.description,
        lesson_id=data.lesson_id, subject_user_id=subject_id)
    session.add(issue)
    await session.commit()
    return issue_out(issue)

@router.get("", response_model=Page[IssueOut], status_code=200)
async def get_my_issues(
    query: Annotated[PageQuery, Query()], user: CurrentUser, session: SessionDep
):
    issues, cursor = await paginate(session, select(Issue)
        .where(Issue.reporter_id == user.id)
        .order_by(Issue.created_at.desc(), Issue.id), query)
    return Page(items=[issue_out(i) for i in issues], next_cursor=cursor)
