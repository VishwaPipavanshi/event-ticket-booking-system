from datetime import datetime
from typing import Any, Protocol

from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.collection import Collection
from pymongo.errors import DuplicateKeyError


class DuplicateAdminEmailError(Exception):
    """Raised when attempting to insert an admin with a duplicate email."""


class AdminRepository(Protocol):
    """Persistence contract for administrator accounts."""

    def ensure_indexes(self) -> None:
        ...

    def create_admin(self, data: dict[str, Any]) -> dict[str, Any]:
        ...

    def find_by_email(self, normalized_email: str) -> dict[str, Any] | None:
        ...

    def find_by_id(self, admin_id: str) -> dict[str, Any] | None:
        ...

    def list_applications(
        self,
        approval_status: str | None = None,
    ) -> list[dict[str, Any]]:
        ...

    def update_approval_status(
        self,
        admin_id: str,
        *,
        approval_status: str,
        approved_by: str,
        approved_at: datetime,
        updated_at: datetime,
    ) -> dict[str, Any] | None:
        ...


class MongoAdminRepository:
    """MongoDB-backed repository for the admins collection."""

    def __init__(self, collection: Collection[dict[str, Any]]) -> None:
        self._collection = collection

    def ensure_indexes(self) -> None:
        self._collection.create_index("normalized_email", unique=True)

    def create_admin(self, data: dict[str, Any]) -> dict[str, Any]:
        document = dict(data)
        try:
            result = self._collection.insert_one(document)
        except DuplicateKeyError as exc:
            raise DuplicateAdminEmailError from exc
        return {**document, "_id": result.inserted_id}

    def find_by_email(self, normalized_email: str) -> dict[str, Any] | None:
        return self._collection.find_one({"normalized_email": normalized_email})

    def find_by_id(self, admin_id: str) -> dict[str, Any] | None:
        if not ObjectId.is_valid(admin_id):
            return None
        return self._collection.find_one({"_id": ObjectId(admin_id)})

    def list_applications(
        self,
        approval_status: str | None = None,
    ) -> list[dict[str, Any]]:
        query = (
            {"approval_status": approval_status}
            if approval_status is not None
            else {}
        )
        return list(self._collection.find(query).sort("created_at", -1))

    def update_approval_status(
        self,
        admin_id: str,
        *,
        approval_status: str,
        approved_by: str,
        approved_at: datetime,
        updated_at: datetime,
    ) -> dict[str, Any] | None:
        if not ObjectId.is_valid(admin_id):
            return None
        return self._collection.find_one_and_update(
            {"_id": ObjectId(admin_id)},
            {
                "$set": {
                    "approval_status": approval_status,
                    "approved_by": approved_by,
                    "approved_at": approved_at,
                    "updated_at": updated_at,
                },
            },
            return_document=ReturnDocument.AFTER,
        )
