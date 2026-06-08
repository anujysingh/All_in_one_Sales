from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timedelta
from backend.database.connection import get_db
from backend.models import Quotation, QuotationItem
from backend.schemas import QuotationCreate, QuotationUpdate, QuotationResponse
import uuid

router = APIRouter(prefix="/quotations", tags=["Quotations"])

@router.get("", response_model=List[QuotationResponse])
def list_quotations(db: Session = Depends(get_db)):
    quotations = db.query(Quotation).all()
    return quotations

@router.post("", response_model=QuotationResponse)
def create_quotation(data: QuotationCreate, db: Session = Depends(get_db)):
    quotation_id = str(uuid.uuid4())
    
    subtotal = 0.0
    items = []
    
    for item_data in data.items:
        item_total = item_data.quantity * item_data.unit_price
        subtotal += item_total
        
        item = QuotationItem(
            id=str(uuid.uuid4()),
            quotation_id=quotation_id,
            description=item_data.description,
            quantity=item_data.quantity,
            unit_price=item_data.unit_price,
            total=item_total
        )
        items.append(item)

    discount_amount = data.discount
    tax_amount = (subtotal - discount_amount) * (data.tax / 100.0)
    total = subtotal - discount_amount + tax_amount

    quotation = Quotation(
        id=quotation_id,
        user_id="system",
        lead_id=data.lead_id,
        title=data.title,
        status="draft",
        subtotal=subtotal,
        tax=data.tax,
        discount=data.discount,
        total=total,
        valid_until=datetime.utcnow() + timedelta(days=30),
        notes=data.notes
    )
    
    db.add(quotation)
    for item in items:
        db.add(item)
        
    db.commit()
    db.refresh(quotation)
    return quotation

@router.get("/{quotation_id}", response_model=QuotationResponse)
def get_quotation(quotation_id: str, db: Session = Depends(get_db)):
    quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")
    return quotation

@router.put("/{quotation_id}", response_model=QuotationResponse)
def update_quotation(quotation_id: str, data: QuotationUpdate, db: Session = Depends(get_db)):
    quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    for key, val in data.model_dump(exclude_unset=True).items():
        setattr(quotation, key, val)

    # Re-calculate totals if discount/tax changes
    discount_amount = quotation.discount
    tax_percent = quotation.tax
    quotation.total = quotation.subtotal - discount_amount + (quotation.subtotal - discount_amount) * (tax_percent / 100.0)

    db.commit()
    db.refresh(quotation)
    return quotation

@router.delete("/{quotation_id}")
def delete_quotation(quotation_id: str, db: Session = Depends(get_db)):
    quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")
    
    db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation_id).delete()
    db.delete(quotation)
    db.commit()
    return {"message": "Quotation deleted"}
