from datetime import UTC, datetime
from unittest.mock import Mock

import pytest
from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from app.authentication.admin_repository import (
    DuplicateAdminEmailError,
    MongoAdminRepository,
)


def test_admin_repository_creates_unique_normalized_email_index() -> None:
    collection = Mock()
    repository = MongoAdminRepository(collection)

    repository.ensure_indexes()

    collection.create_index.assert_called_once_with(
        "normalized_email",
        unique=True,
    )


def test_admin_repository_uses_parameterized_normalized_email_query() -> None:
    collection = Mock()
    collection.find_one.return_value = None
    repository = MongoAdminRepository(collection)

    assert repository.find_by_email("admin@example.com") is None
    collection.find_one.assert_called_once_with(
        {"normalized_email": "admin@example.com"},
    )


def test_admin_repository_maps_duplicate_key_to_domain_error() -> None:
    collection = Mock()
    collection.insert_one.side_effect = DuplicateKeyError("duplicate")
    repository = MongoAdminRepository(collection)

    with pytest.raises(DuplicateAdminEmailError):
        repository.create_admin(
            {
                "email": "admin@example.com",
                "normalized_email": "admin@example.com",
                "password_hash": "$argon2id$test",
                "role": "event_admin",
                "approval_status": "pending",
                "account_status": "active",
            },
        )


def test_admin_repository_returns_none_for_invalid_object_id() -> None:
    collection = Mock()
    repository = MongoAdminRepository(collection)

    assert repository.find_by_id("not-an-object-id") is None
    collection.find_one.assert_not_called()


def test_admin_repository_lists_applications_by_approval_status() -> None:
    collection = Mock()
    cursor = Mock()
    cursor.sort.return_value = [{"email": "pending@example.com"}]
    collection.find.return_value = cursor
    repository = MongoAdminRepository(collection)

    result = repository.list_applications(approval_status="pending")

    assert result == [{"email": "pending@example.com"}]
    collection.find.assert_called_once_with({"approval_status": "pending"})
    cursor.sort.assert_called_once_with("created_at", -1)


def test_admin_repository_updates_approval_fields() -> None:
    admin_id = ObjectId()
    now = datetime.now(UTC)
    collection = Mock()
    collection.find_one_and_update.return_value = {
        "_id": admin_id,
        "approval_status": "approved",
    }
    repository = MongoAdminRepository(collection)

    updated = repository.update_approval_status(
        str(admin_id),
        approval_status="approved",
        approved_by="super-id",
        approved_at=now,
        updated_at=now,
    )

    assert updated is not None
    assert updated["approval_status"] == "approved"
    collection.find_one_and_update.assert_called_once()
