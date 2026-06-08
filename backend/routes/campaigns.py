from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database.connection import get_db
from backend.models import Campaign, CampaignLead, Lead, CAMPAIGN_STATUSES
from backend.schemas import (
    CampaignCreate, CampaignUpdate, CampaignResponse,
    AssignLeadsRequest, LeadResponse, MessageResponse,
)
from backend.utils.supabase_auth import CurrentUser, get_current_user

router = APIRouter(prefix="/campaigns", tags=["Campaigns"])


def _to_response(db: Session, campaign: Campaign) -> CampaignResponse:
    count = db.query(CampaignLead).filter(CampaignLead.campaign_id == campaign.id).count()
    resp = CampaignResponse.model_validate(campaign)
    resp.leads_count = count
    return resp


def _get_owned(db: Session, campaign_id: str, user: CurrentUser) -> Campaign:
    campaign = db.query(Campaign).filter(
        Campaign.id == campaign_id, Campaign.user_id == user.id
    ).first()
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return campaign


@router.get("", response_model=list[CampaignResponse])
def list_campaigns(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    campaigns = (
        db.query(Campaign)
        .filter(Campaign.user_id == user.id)
        .order_by(Campaign.created_at.desc())
        .all()
    )
    return [_to_response(db, c) for c in campaigns]


@router.post("", response_model=CampaignResponse, status_code=201)
def create_campaign(
    data: CampaignCreate,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    if data.status not in CAMPAIGN_STATUSES:
        raise HTTPException(status_code=422, detail=f"Invalid status. Allowed: {', '.join(CAMPAIGN_STATUSES)}")
    campaign = Campaign(user_id=user.id, **data.model_dump())
    db.add(campaign)
    db.commit()
    db.refresh(campaign)
    return _to_response(db, campaign)


@router.get("/{campaign_id}", response_model=CampaignResponse)
def get_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    return _to_response(db, _get_owned(db, campaign_id, user))


@router.put("/{campaign_id}", response_model=CampaignResponse)
def update_campaign(
    campaign_id: str,
    data: CampaignUpdate,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    campaign = _get_owned(db, campaign_id, user)
    updates = data.model_dump(exclude_unset=True)
    if "status" in updates and updates["status"] not in CAMPAIGN_STATUSES:
        raise HTTPException(status_code=422, detail=f"Invalid status. Allowed: {', '.join(CAMPAIGN_STATUSES)}")
    for key, value in updates.items():
        setattr(campaign, key, value)
    db.commit()
    db.refresh(campaign)
    return _to_response(db, campaign)


@router.delete("/{campaign_id}", response_model=MessageResponse)
def delete_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    campaign = _get_owned(db, campaign_id, user)
    db.delete(campaign)
    db.commit()
    return MessageResponse(message="Campaign deleted")


@router.get("/{campaign_id}/leads", response_model=list[LeadResponse])
def list_campaign_leads(
    campaign_id: str,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    _get_owned(db, campaign_id, user)
    leads = (
        db.query(Lead)
        .join(CampaignLead, CampaignLead.lead_id == Lead.id)
        .filter(CampaignLead.campaign_id == campaign_id)
        .order_by(Lead.created_at.desc())
        .all()
    )
    return [LeadResponse.model_validate(l) for l in leads]


@router.post("/{campaign_id}/leads", response_model=MessageResponse)
def assign_leads(
    campaign_id: str,
    data: AssignLeadsRequest,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    _get_owned(db, campaign_id, user)
    # Only assign leads the user actually owns.
    owned = {
        l.id for l in db.query(Lead.id).filter(
            Lead.id.in_(data.lead_ids), Lead.user_id == user.id
        ).all()
    }
    existing = {
        cl.lead_id for cl in db.query(CampaignLead.lead_id).filter(
            CampaignLead.campaign_id == campaign_id
        ).all()
    }
    added = 0
    for lead_id in owned - existing:
        db.add(CampaignLead(campaign_id=campaign_id, lead_id=lead_id))
        added += 1
    db.commit()
    return MessageResponse(message=f"{added} lead(s) assigned")


@router.delete("/{campaign_id}/leads/{lead_id}", response_model=MessageResponse)
def remove_lead(
    campaign_id: str,
    lead_id: str,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    _get_owned(db, campaign_id, user)
    link = db.query(CampaignLead).filter(
        CampaignLead.campaign_id == campaign_id, CampaignLead.lead_id == lead_id
    ).first()
    if link:
        db.delete(link)
        db.commit()
    return MessageResponse(message="Lead removed from campaign")
