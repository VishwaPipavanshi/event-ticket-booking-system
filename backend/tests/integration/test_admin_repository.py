import os
from uuid import uuid4

import pytest
from pymongo import MongoClient

from app.authentication.admin_repository import (
    DuplicateAdminEmailError,
    MongoAdminRepository,
)

pytestmark = pytest.mark.integration


@pytest.fixture
def mongo_admin_repository():
    uri = os.getenv("MONGODB_TEST_URI")
    if not uri:
        pytest.skip("MONGODB_TEST_URI is not configured")

    client = MongoClient(uri, serverSelectionTimeoutMS=5000)
    database_name = f"test_admin_{uuid4().hex[:12]}"
    database = client[database_name]
    repository = MongoAdminRepository(database["admins"])
    repository.ensure_indexes()

    yield repository

    client.drop_database(database_name)
    client.close()


def test_admin_repository_persists_and_rejects_duplicate_email(
    mongo_admin_repository: MongoAdminRepository,
) -> None:
    admin = mongo_admin_repository.create_admin(
        {
            "email": "admin@example.com",
            "normalized_email": "admin@example.com",
            "password_hash": "$argon2id$test",
            "role": "event_admin",
            "approval_status": "pending",
            "account_status": "active",
        },
    )

    assert admin["normalized_email"] == "admin@example.com"
    assert mongo_admin_repository.find_by_email("admin@example.com") is not None

    with pytest.raises(DuplicateAdminEmailError):
        mongo_admin_repository.create_admin(
            {
                "email": "admin@example.com",
                "normalized_email": "admin@example.com",
                "password_hash": "$argon2id$other",
                "role": "event_admin",
                "approval_status": "pending",
                "account_status": "active",
            },
        )
