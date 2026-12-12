import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db_session
from app.main import create_app
from app.modules.auth.service import AuthService


@pytest.mark.asyncio
async def test_refresh_rotation_reuse_detection_and_password_reset(
    sqlite_session: AsyncSession,
) -> None:
    app = create_app()

    async def _override_db():
        yield sqlite_session

    app.dependency_overrides[get_db_session] = _override_db

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        reg_resp = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "campus.lead@bits.ac.in",
                "password": "OldPassword#1",
                "full_name": "Ishaan Verma",
            },
        )
        assert reg_resp.status_code == 201
        first_refresh_cookie = reg_resp.cookies.get("square_refresh_token")
        assert first_refresh_cookie is not None

        # Rotate refresh token once
        client.cookies.set("square_refresh_token", first_refresh_cookie)
        rot_resp = await client.post("/api/v1/auth/refresh")
        assert rot_resp.status_code == 200
        second_refresh_cookie = rot_resp.cookies.get("square_refresh_token")
        assert second_refresh_cookie is not None
        assert second_refresh_cookie != first_refresh_cookie

        # Replaying old refresh token triggers reuse detection and revokes family
        client.cookies.set("square_refresh_token", first_refresh_cookie)
        replay_resp = await client.post("/api/v1/auth/refresh")
        assert replay_resp.status_code == 401

        client.cookies.set("square_refresh_token", second_refresh_cookie)
        revoked_resp = await client.post("/api/v1/auth/refresh")
        assert revoked_resp.status_code == 401

        # Password reset flow
        reset_token = await AuthService(sqlite_session).request_password_reset(
            "campus.lead@bits.ac.in"
        )
        assert reset_token is not None

        reset_resp = await client.post(
            "/api/v1/auth/reset-password",
            json={"token": reset_token, "new_password": "NewStrongPassword#2"},
        )
        assert reset_resp.status_code == 200

        login_resp = await client.post(
            "/api/v1/auth/login",
            json={
                "email": "campus.lead@bits.ac.in",
                "password": "NewStrongPassword#2",
            },
        )
        assert login_resp.status_code == 200
        access_token = login_resp.json()["data"]["access_token"]

        # Verify email flow
        user = await AuthService(sqlite_session).users.get_by_email(
            "campus.lead@bits.ac.in"
        )
        assert user is not None
        verify_token = await AuthService(sqlite_session).send_verification_email(user)
        verify_resp = await client.post(
            "/api/v1/auth/verify-email",
            json={"token": verify_token},
        )
        assert verify_resp.status_code == 200
        assert verify_resp.json()["data"]["is_verified"] is True

        # Profile update + Addresses CRUD with default switching
        prof_resp = await client.patch(
            "/api/v1/users/me",
            headers={"Authorization": f"Bearer {access_token}"},
            json={"full_name": "Ishaan V.", "phone": "+919876543210"},
        )
        assert prof_resp.status_code == 200
        assert prof_resp.json()["data"]["full_name"] == "Ishaan V."

        addr1 = await client.post(
            "/api/v1/users/me/addresses",
            headers={"Authorization": f"Bearer {access_token}"},
            json={
                "label": "Hostel",
                "recipient_name": "Ishaan Verma",
                "phone": "+919876543210",
                "line1": "Bhawan 4, Room 212",
                "city": "Pilani",
                "state": "Rajasthan",
                "postal_code": "333031",
                "is_default": True,
            },
        )
        assert addr1.status_code == 201
        addr1_id = addr1.json()["data"]["id"]

        addr2 = await client.post(
            "/api/v1/users/me/addresses",
            headers={"Authorization": f"Bearer {access_token}"},
            json={
                "label": "Home",
                "recipient_name": "Ishaan Verma",
                "phone": "+919876543210",
                "line1": "12 MG Road",
                "city": "Jaipur",
                "state": "Rajasthan",
                "postal_code": "302001",
                "is_default": True,
            },
        )
        assert addr2.status_code == 201

        list_resp = await client.get(
            "/api/v1/users/me/addresses",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        assert list_resp.status_code == 200
        addrs = list_resp.json()["data"]
        assert len(addrs) == 2
        defaults = [a for a in addrs if a["is_default"]]
        assert len(defaults) == 1
        assert defaults[0]["label"] == "Home"

        del_resp = await client.delete(
            f"/api/v1/users/me/addresses/{addr1_id}",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        assert del_resp.status_code == 200
