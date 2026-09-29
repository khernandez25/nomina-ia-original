"""Router /admin/usuarios: gestión de usuarios y roles."""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from ..infrastructure.password_hasher import hash_password


class UsuarioIn(BaseModel):
    email: str
    password: str
    nombre_completo: str
    rol: str  # SUPER_ADMIN, ADMIN, JEFE_NOMINA, AUTORIZADOR, AUXILIAR, AUDITOR, DIRECTIVO, EMPLEADO
    tenant_id: str | None = None
    activo: bool = True


class UsuarioOut(BaseModel):
    id: UUID
    email: str
    nombre_completo: str
    rol: str
    tenant_id: UUID | None
    activo: bool
    last_login_at: str | None
    created_at: str | None


class CambiarRolIn(BaseModel):
    rol: str


class CambiarPasswordIn(BaseModel):
    nueva_password: str


class UsuarioUpdateIn(BaseModel):
    nombre_completo: str | None = None
    email: str | None = None
    activo: bool | None = None


async def _get_session() -> AsyncSession:
    raise NotImplementedError


async def _get_tenant_id(x_tenant_id: str | None = Header(default=None)) -> UUID:
    from ....core.tenant.domain.tenant_context import TenantContext
    ctx = TenantContext.current()
    if ctx and ctx.tenant_id:
        return ctx.tenant_id
    if x_tenant_id is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "X-Tenant-Id requerido")
    return UUID(x_tenant_id)


ROLES_VALIDOS = [
    "SUPER_ADMIN", "ADMIN", "JEFE_NOMINA", "AUTORIZADOR",
    "AUXILIAR", "AUDITOR", "DIRECTIVO", "EMPLEADO",
]


def create_router() -> APIRouter:
    router = APIRouter(prefix="/admin/usuarios", tags=["administracion usuarios"])

    @router.get("", response_model=list[UsuarioOut])
    async def listar_usuarios(
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        rows = (await session.execute(text(
            "SELECT id, email, nombre_completo, rol, tenant_id, activo, last_login_at, created_at "
            "FROM users ORDER BY nombre_completo"
        ))).all()
        return [UsuarioOut(
            id=r[0], email=r[1], nombre_completo=r[2], rol=r[3],
            tenant_id=r[4], activo=r[5],
            last_login_at=r[6].isoformat() if r[6] else None,
            created_at=r[7].isoformat() if r[7] else None,
        ) for r in rows]

    @router.get("/me", response_model=UsuarioOut)
    async def mi_perfil(
        session: AsyncSession = Depends(_get_session),
    ):
        """Perfil del usuario autenticado (self-service, sin requerir permisos
        de administracion). El frontend lo usa para mostrar nombre/email en
        vez del UUID crudo del claim `sub` (auditoria §4b)."""
        from ....core.tenant.domain.tenant_context import TenantContext
        ctx = TenantContext.current()
        if ctx is None or ctx.user_id is None:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "No autenticado")

        r = (await session.execute(text(
            "SELECT id, email, nombre_completo, rol, tenant_id, activo, last_login_at, created_at "
            "FROM users WHERE id = :id"
        ), {"id": str(ctx.user_id)})).first()
        if not r:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuario no encontrado")
        return UsuarioOut(
            id=r[0], email=r[1], nombre_completo=r[2], rol=r[3],
            tenant_id=r[4], activo=r[5],
            last_login_at=r[6].isoformat() if r[6] else None,
            created_at=r[7].isoformat() if r[7] else None,
        )

    @router.post("", response_model=UsuarioOut, status_code=status.HTTP_201_CREATED)
    async def crear_usuario(
        body: UsuarioIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        if body.rol not in ROLES_VALIDOS:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY,
                f"Rol invalido. Validos: {', '.join(ROLES_VALIDOS)}")

        # Verificar email no duplicado
        existing = (await session.execute(text(
            "SELECT id FROM users WHERE email = :email"
        ), {"email": body.email})).first()
        if existing:
            raise HTTPException(status.HTTP_409_CONFLICT, "Email ya registrado")

        uid = uuid4()
        tid = UUID(body.tenant_id) if body.tenant_id else tenant_id
        ph = hash_password(body.password)

        await session.execute(text("""
            INSERT INTO users (id, tenant_id, email, password_hash, nombre_completo, rol, activo, failed_login_attempts, created_at)
            VALUES (:id, :tid, :email, :ph, :nombre, :rol, :activo, 0, :created)
        """), {
            "id": str(uid), "tid": str(tid), "email": body.email,
            "ph": ph, "nombre": body.nombre_completo, "rol": body.rol,
            "activo": body.activo, "created": datetime.now(timezone.utc),
        })
        await session.commit()

        return UsuarioOut(
            id=uid, email=body.email, nombre_completo=body.nombre_completo,
            rol=body.rol, tenant_id=tid, activo=body.activo,
            last_login_at=None, created_at=datetime.now(timezone.utc).isoformat(),
        )

    @router.patch("/{usuario_id}/rol", response_model=UsuarioOut)
    async def cambiar_rol(
        usuario_id: UUID,
        body: CambiarRolIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        if body.rol not in ROLES_VALIDOS:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Rol invalido")

        result = await session.execute(text(
            "UPDATE users SET rol = :rol WHERE id = :id RETURNING id, email, nombre_completo, rol, tenant_id, activo, last_login_at, created_at"
        ), {"rol": body.rol, "id": str(usuario_id)})
        r = result.first()
        if not r:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuario no encontrado")
        await session.commit()

        return UsuarioOut(
            id=r[0], email=r[1], nombre_completo=r[2], rol=r[3],
            tenant_id=r[4], activo=r[5],
            last_login_at=r[6].isoformat() if r[6] else None,
            created_at=r[7].isoformat() if r[7] else None,
        )

    @router.patch("/{usuario_id}", response_model=UsuarioOut)
    async def actualizar_usuario(
        usuario_id: UUID,
        body: UsuarioUpdateIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        updates = body.model_dump(exclude_none=True)
        if not updates:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Nada que actualizar")

        set_clauses = ", ".join(f"{k} = :{k}" for k in updates)
        updates["id"] = str(usuario_id)
        result = await session.execute(text(
            f"UPDATE users SET {set_clauses} WHERE id = :id "
            "RETURNING id, email, nombre_completo, rol, tenant_id, activo, last_login_at, created_at"
        ), updates)
        r = result.first()
        if not r:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuario no encontrado")
        await session.commit()

        return UsuarioOut(
            id=r[0], email=r[1], nombre_completo=r[2], rol=r[3],
            tenant_id=r[4], activo=r[5],
            last_login_at=r[6].isoformat() if r[6] else None,
            created_at=r[7].isoformat() if r[7] else None,
        )

    @router.post("/{usuario_id}/reset-password")
    async def reset_password(
        usuario_id: UUID,
        body: CambiarPasswordIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        ph = hash_password(body.nueva_password)
        result = await session.execute(text(
            "UPDATE users SET password_hash = :ph, failed_login_attempts = 0, locked_until = NULL WHERE id = :id"
        ), {"ph": ph, "id": str(usuario_id)})
        if result.rowcount == 0:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuario no encontrado")
        await session.commit()
        return {"ok": True, "mensaje": "Password reseteado"}

    @router.delete("/{usuario_id}", status_code=status.HTTP_204_NO_CONTENT)
    async def desactivar_usuario(
        usuario_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        await session.execute(text(
            "UPDATE users SET activo = false WHERE id = :id"
        ), {"id": str(usuario_id)})
        await session.commit()

    return router


get_session_dependency = _get_session
