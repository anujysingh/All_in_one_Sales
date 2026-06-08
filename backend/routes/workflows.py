from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from backend.database.connection import get_db
from backend.models import Workflow, WorkflowStep
from backend.schemas import WorkflowCreate, WorkflowUpdate, WorkflowResponse
import uuid

router = APIRouter(prefix="/workflows", tags=["Workflows"])

@router.get("", response_model=List[WorkflowResponse])
def list_workflows(db: Session = Depends(get_db)):
    workflows = db.query(Workflow).all()
    return workflows

@router.post("", response_model=WorkflowResponse)
def create_workflow(data: WorkflowCreate, db: Session = Depends(get_db)):
    workflow_id = str(uuid.uuid4())
    workflow = Workflow(
        id=workflow_id,
        user_id="system",
        name=data.name,
        channel=data.channel,
        steps_count=len(data.steps),
        status="active" if len(data.steps) > 0 else "draft"
    )
    db.add(workflow)
    db.commit()

    for step_data in data.steps:
        step = WorkflowStep(
            id=str(uuid.uuid4()),
            workflow_id=workflow_id,
            step_number=step_data.step_number,
            title=step_data.title,
            description=step_data.description,
            action_type=step_data.action_type,
            delay_hours=step_data.delay_hours
        )
        db.add(step)

    db.commit()
    db.refresh(workflow)
    return workflow

@router.get("/{workflow_id}", response_model=WorkflowResponse)
def get_workflow(workflow_id: str, db: Session = Depends(get_db)):
    workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return workflow

@router.put("/{workflow_id}", response_model=WorkflowResponse)
def update_workflow(workflow_id: str, data: WorkflowUpdate, db: Session = Depends(get_db)):
    workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")

    for key, val in data.model_dump(exclude_unset=True).items():
        setattr(workflow, key, val)

    db.commit()
    db.refresh(workflow)
    return workflow

@router.delete("/{workflow_id}")
def delete_workflow(workflow_id: str, db: Session = Depends(get_db)):
    workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    # Delete related steps first
    db.query(WorkflowStep).filter(WorkflowStep.workflow_id == workflow_id).delete()
    db.delete(workflow)
    db.commit()
    return {"message": "Workflow deleted"}
