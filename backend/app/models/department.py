from sqlalchemy import Column, Integer, String
from sqlalchemy.orm import relationship
from app.db.session import Base

class Department(Base):
    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(String(255), nullable=True)

    parameters = relationship("LabTestParameter", back_populates="department", cascade="all, delete-orphan")
    tests = relationship("LabTest", back_populates="department", cascade="all, delete-orphan")
