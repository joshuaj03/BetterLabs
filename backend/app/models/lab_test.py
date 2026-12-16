from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.db.session import Base

class LabTestParameterLink(Base):
    __tablename__ = "lab_test_parameter_links"

    id = Column(Integer, primary_key=True, index=True)
    lab_test_id = Column(Integer, ForeignKey("lab_tests.id", ondelete="CASCADE"), nullable=False)
    parameter_id = Column(Integer, ForeignKey("lab_test_parameters.id", ondelete="CASCADE"), nullable=False)
    display_order = Column(Integer, default=1, nullable=False)

    lab_test = relationship("LabTest", back_populates="parameter_links")
    parameter = relationship("LabTestParameter", back_populates="test_links")

class LabTest(Base):
    __tablename__ = "lab_tests"

    id = Column(Integer, primary_key=True, index=True)
    test_code = Column(String(50), unique=True, nullable=False, index=True)
    test_name = Column(String(200), nullable=False, index=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False)
    test_class = Column(String(50), default="Routine test", nullable=False)  # "Routine test" | "Special test"
    hide_test_name_in_result = Column(Boolean, default=False, nullable=False)
    total_amount = Column(Float, default=0.0, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    department = relationship("Department", back_populates="tests")
    parameter_links = relationship(
        "LabTestParameterLink",
        back_populates="lab_test",
        cascade="all, delete-orphan",
        order_by="LabTestParameterLink.display_order"
    )
