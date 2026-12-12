import os
from uuid import uuid4

import pytest
from pymongo import MongoClient

from app.authentication.repository import (
    DuplicateEmailError,
    MongoUserRepository,
)


pytestmark = pytest.mark.integration


@pytest.fixture
def mongo_repository():
    uri = os.getenv("MONGODB_TEST_URI")
    if not uri:
        pytest.skip("MONGODB_TEST_URI is not configured")

    client = MongoClient(uri, serverSelectionTimeoutMS=2000)
    database_name = f"customer_auth_test_{uuid4().hex}"
    database = client[database_name]
    repository = MongoUserRepository(database["users"])
    repository.ensure_indexes()

    yield repository

    client.drop_database(database_name)
    client.close()


def test_repository_persists_and_rejects_duplicate_email(
    mongo_repository: MongoUserRepository,
) -> None:
    customer = mongo_repository.create_customer(
        {
            "email": "customer@example.com",
            "password_hash": "$argon2id$test",
            "role": "customer",
            "status": "active",
        },
    )

    assert customer["email"] == "customer@example.com"
    assert mongo_repository.find_by_email("customer@example.com") is not None

    with pytest.raises(DuplicateEmailError):
        mongo_repository.create_customer(
            {
                "email": "customer@example.com",
+                "password_hash": "$argon2id$other",
                "role": "customer",
                "status": "active",
            },
        )
