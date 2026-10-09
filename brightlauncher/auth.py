"""Login com conta Microsoft (fluxo de código de dispositivo).

Cadeia: Microsoft OAuth -> Xbox Live -> XSTS -> Minecraft Services.
É necessário um Client ID de um app registrado no Azure (veja o README).
"""

import json
import os
import time
import urllib.error
from typing import Callable, Optional

from . import net, paths

MS_DEVICE_CODE = "https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode"
MS_TOKEN = "https://login.microsoftonline.com/consumers/oauth2/v2.0/token"
XBL_AUTH = "https://user.auth.xboxlive.com/user/authenticate"
XSTS_AUTH = "https://xsts.auth.xboxlive.com/xsts/authorize"
MC_LOGIN = "https://api.minecraftservices.com/authentication/login_with_xbox"
MC_ENTITLEMENTS = "https://api.minecraftservices.com/entitlements/mcstore"
MC_PROFILE = "https://api.minecraftservices.com/minecraft/profile"
SCOPE = "XboxLive.signin offline_access"

XSTS_ERRORS = {
    2148916233: "Esta conta Microsoft não tem perfil Xbox. Entre em xbox.com uma vez para criar.",
    2148916235: "Xbox Live não está disponível no seu país.",
    2148916238: "Conta de menor de idade: precisa ser adicionada a uma família pelo responsável.",
}


class AuthError(Exception):
    pass


def client_id() -> str:
    cid = os.environ.get("BRIGHT_CLIENT_ID")
    if not cid and paths.CONFIG_FILE.exists():
        cid = json.loads(paths.CONFIG_FILE.read_text()).get("client_id")
    if not cid:
        raise AuthError(
            "Client ID do Azure não configurado. Defina BRIGHT_CLIENT_ID ou rode "
            "'python -m brightlauncher config client_id <ID>'. Veja o README.")
    return cid


def _http_error_body(e: urllib.error.HTTPError) -> dict:
    try:
        return json.loads(e.read().decode() or "{}")
    except ValueError:
        return {}


def _device_code_login(on_code: Callable[[str, str], None]) -> dict:
    cid = client_id()
    try:
        dc = net.post_form(MS_DEVICE_CODE, {"client_id": cid, "scope": SCOPE})
    except urllib.error.HTTPError as e:
        body = _http_error_body(e)
        raise AuthError(f"A Microsoft recusou o Client ID ({body.get('error', e.code)}). Confira se o app "
                        "aceita contas pessoais e se 'Allow public client flows' está ativo.")
    on_code(dc["verification_uri"], dc["user_code"])
    interval = dc.get("interval", 5)
    deadline = time.time() + dc.get("expires_in", 900)
    while time.time() < deadline:
        time.sleep(interval)
        try:
            return net.post_form(MS_TOKEN, {
                "grant_type": "urn:ietf:params:oauth:grant-type:device_code",
                "client_id": cid,
                "device_code": dc["device_code"],
            })
        except urllib.error.HTTPError as e:
            err = _http_error_body(e).get("error")
            if err == "authorization_pending":
                continue
            if err == "slow_down":
                interval += 5
                continue
            raise AuthError(f"Login Microsoft falhou: {err or e}")
    raise AuthError("O código expirou antes do login ser concluído.")


def _refresh_ms(refresh_token: str) -> dict:
    try:
        return net.post_form(MS_TOKEN, {
            "grant_type": "refresh_token",
            "client_id": client_id(),
            "refresh_token": refresh_token,
            "scope": SCOPE,
        })
    except urllib.error.HTTPError as e:
        raise AuthError(f"Sessão expirada, faça login novamente ({_http_error_body(e).get('error', e)})")


def _minecraft_from_ms(ms_access_token: str) -> dict:
    xbl = net.post_json(XBL_AUTH, {
        "Properties": {"AuthMethod": "RPS", "SiteName": "user.auth.xboxlive.com",
                       "RpsTicket": f"d={ms_access_token}"},
        "RelyingParty": "http://auth.xboxlive.com",
        "TokenType": "JWT",
    })
    try:
        xsts = net.post_json(XSTS_AUTH, {
            "Properties": {"SandboxId": "RETAIL", "UserTokens": [xbl["Token"]]},
            "RelyingParty": "rp://api.minecraftservices.com/",
            "TokenType": "JWT",
        })
    except urllib.error.HTTPError as e:
        code = _http_error_body(e).get("XErr")
        raise AuthError(XSTS_ERRORS.get(code, f"Erro XSTS {code or e}"))
    uhs = xsts["DisplayClaims"]["xui"][0]["uhs"]
    try:
        mc = net.post_json(MC_LOGIN, {"identityToken": f"XBL3.0 x={uhs};{xsts['Token']}"})
    except urllib.error.HTTPError as e:
        if e.code == 403:
            raise AuthError("A Mojang recusou o Client ID. Apps novos precisam ser aprovados "
                            "para a API do Minecraft (veja o README).")
        raise
    bearer = {"Authorization": f"Bearer {mc['access_token']}"}
    try:
        profile = net.get_json(MC_PROFILE, bearer)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            raise AuthError("Esta conta não possui o Minecraft Java Edition.")
        raise
    return {
        "name": profile["name"],
        "uuid": profile["id"],
        "access_token": mc["access_token"],
        "expires_at": time.time() + mc.get("expires_in", 86400) - 300,
        "xuid": "",
    }


def load_accounts() -> dict:
    if paths.ACCOUNTS_FILE.exists():
        return json.loads(paths.ACCOUNTS_FILE.read_text())
    return {"active": None, "accounts": {}}


def save_accounts(data: dict) -> None:
    paths.ACCOUNTS_FILE.parent.mkdir(parents=True, exist_ok=True)
    paths.ACCOUNTS_FILE.write_text(json.dumps(data, indent=2))
    try:
        paths.ACCOUNTS_FILE.chmod(0o600)
    except OSError:
        pass


def login(on_code: Callable[[str, str], None]) -> dict:
    ms = _device_code_login(on_code)
    account = _minecraft_from_ms(ms["access_token"])
    account["refresh_token"] = ms["refresh_token"]
    data = load_accounts()
    data["accounts"][account["uuid"]] = account
    data["active"] = account["uuid"]
    save_accounts(data)
    return account


def logout(uuid: Optional[str] = None) -> None:
    data = load_accounts()
    uuid = uuid or data.get("active")
    data["accounts"].pop(uuid, None)
    if data.get("active") == uuid:
        data["active"] = next(iter(data["accounts"]), None)
    save_accounts(data)


def active_account() -> dict:
    """Retorna a conta ativa com token válido, renovando se necessário."""
    data = load_accounts()
    uuid = data.get("active")
    if not uuid or uuid not in data["accounts"]:
        raise AuthError("Nenhuma conta logada. Rode 'python -m brightlauncher login'.")
    account = data["accounts"][uuid]
    if time.time() >= account.get("expires_at", 0):
        ms = _refresh_ms(account["refresh_token"])
        fresh = _minecraft_from_ms(ms["access_token"])
        fresh["refresh_token"] = ms.get("refresh_token", account["refresh_token"])
        account = fresh
        data["accounts"][uuid] = account
        save_accounts(data)
    return account
