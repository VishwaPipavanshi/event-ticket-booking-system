from typing import Any, Protocol

from bson import ObjectId
from pymongo.collection import Collection
from pymongo.errors import DuplicateKeyError


class DuplicateEmailError(Exception):
    """Raised when attempting to insert a customer with a duplicate email."""


class UserRepository(Protocol):
    """Persistence contract for customer user records."""

    def ensure_indexes(self) -> None:
        ...

    def create_customer(self, data: dict[str, Any]) -> dict[str, Any]:
        ...

    def find_by_email(self, email: str) -> dict[str, Any] | None:
        ...

    def find_by_id(self, customer_id: str) -> dict[str, Any] | None:
        ...


class MongoUserRepository:
    """MongoDB-backed repository for the users collection."""

    def __init__(self, collection: Collection[dict[str, Any]]) -> None:
        self._collection = collection

    def ensure_indexes(self) -> None:
        self._collection.create_index("email", unique=True)

    def create_customer(self, data: dict[str, Any]) -> dict[str, Any]:
        document = dict(data)
        try:
            result = self._collection.insert_one(document)
        except DuplicateKeyError as exc:
            raise DuplicateEmailError from exc
        return {**document, "_id": result.inserted_id}

    def find_by_email(self, email: str) -> dict[str, Any] | None:
        return self._collection.find_one({"email": email})

    def find_by_id(self, customer_id: str) -> dict[str, Any] | None:
        if not ObjectId.is_valid(customer_id):
            return None
        return self._collection.find_one({"_id": ObjectId(customer_id)})
