import os
from functools import lru_cache

from pymongo import MongoClient
from pymongo.database import Database


@lru_cache(maxsize=1)
def get_mongo_client() -> MongoClient:
    """Create and cache a MongoDB client from the configured URI."""
    uri = os.getenv("MONGODB_URI")
    if not uri:
        raise RuntimeError("MONGODB_URI environment variable is not configured")
    return MongoClient(uri)


def get_database() -> Database:
    """Return the configured MongoDB database instance."""
    database_name = os.getenv("MONGODB_DATABASE", "event_ticket_booking")
    return get_mongo_client()[database_name]
