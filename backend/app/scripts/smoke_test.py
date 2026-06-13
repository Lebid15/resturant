from fastapi.testclient import TestClient
from app.main import app


def main() -> None:
    client = TestClient(app)
    assert client.get('/health').status_code == 200
    login = client.post('/api/v1/auth/login', json={'username': 'admin', 'password': 'admin123456'})
    assert login.status_code == 200, login.text
    token = login.json()['access_token']
    headers = {'Authorization': f'Bearer {token}'}
    assert client.get('/api/v1/admin/restaurants/dashboard', headers=headers).status_code == 200
    print('Backend smoke test passed')


if __name__ == '__main__':
    main()
