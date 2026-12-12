from unittest.mock import Mock

import pytest
from bson import ObjectId

from app.authentication.repository import (
    DuplicateEmailError,
    MongoUserRepository,
)


def test_repository_uses_parameterized_email_query() -> None:
    collection = Mock()
    collection.find_one.return_value = None
    repository = MongoUserRepository(collection)

    assert repository.find_by_email("customer@example.com") is None
    collection.find_one.assert_called_once_with(
        {"email": "customer@example.com"},
    )


def test_repository_creates_unique_email_index() -> None:
    collection = Mock()
    repository = MongoUserRepository(collection)

    repository.ensure_indexes()

    collection.create_index.assert_called_once_with("email", unique=True)


def test_repository_maps_duplicate_key_to_domain_error() -> None:
    collection = Mock()
    collection.insert_one.side_effect = __import__(
        "pymongo.errors",
        fromlist=["DuplicateKeyError"],
    ).DuplicateKeyError("duplicate")
    repository = MongoUserRepository(collection)

    with pytest.raises(DuplicateEmailError):
        repository.create_customer(
            {
                "email": "customer@example.com",
                "password_hash": "$argon2id$test",
                "role": "customer",
                "status": "active",
            },
        )


def test_repository_returns_customer_by_id() -> None:
    customer_id = ObjectId()
    collection = Mock()
    collection.find_one.return_value = {
        "_id": customer_id,
        "email": "customer@example.com",
    }
    repository = MongoUserRepository(collection)

    customer = repository.find_by_id(str(customer_id))

    assert customer is not None
    assert customer["_id"] == customer_id
    collection.find_one.assert_called_once_with({"_id": customer_id})
