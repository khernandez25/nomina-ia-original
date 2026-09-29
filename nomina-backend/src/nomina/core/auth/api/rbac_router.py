"""Router /admin/roles y /admin/permisos: RBAC completo."""
from __future__ import annotations

from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select, text, delete
from sqlalchemy.ext.asyncio import AsyncSession


class RolIn(BaseModel):
    nombre: str
    descripcion: str = ""

class RolOut(BaseModel):
    id: UUID
    nombre: str
    descripcion: str
    activo: bool
    permisos: list[str]

class PermisoOut(BaseModel):
    id: UUID
    codigo: str
    nombre: str
    tipo: str
    modulo: str

class AsignarPermisosIn(BaseModel):
    permiso_ids: list[UUID]

class AsignarRolesIn(BaseModel):
    rol_ids: list[UUID]

class UsuarioRolesOut(BaseModel):
    usuario_id: UUID
    roles: list[RolOut]


class MisPermisosOut(BaseModel):
    """Permisos efectivos del usuario autenticado.

    ``acceso_total=True`` para SUPER_ADMIN/ADMIN (bypass explícito, igual que
    el resto del backend hoy) — el frontend no debe filtrar el menú en ese
    caso. Para el resto, ``permisos`` es la unión de los códigos de permiso
    de todos los roles RBAC activos asignados al usuario.
    """
    acceso_total: bool
    permisos: list[str]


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


def create_router() -> APIRouter:
    router = APIRouter(tags=["roles y permisos"])

    # === Permisos efectivos del usuario autenticado ===

    @router.get("/admin/mis-permisos", response_model=MisPermisosOut)
    async def mis_permisos(
        session: AsyncSession = Depends(_get_session),
    ):
        from ....core.tenant.domain.tenant_context import TenantContext
        ctx = TenantContext.current()
        if ctx is None or ctx.user_id is None:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "No autenticado")

        if ctx.rol in ("SUPER_ADMIN", "ADMIN"):
            return MisPermisosOut(acceso_total=True, permisos=[])

        rows = (await session.execute(text("""
            SELECT DISTINCT p.codigo
            FROM usuario_rol ur
            JOIN rol r ON r.id = ur.rol_id AND r.activo
            JOIN rol_permiso rp ON rp.rol_id = r.id
            JOIN permiso p ON p.id = rp.permiso_id
            WHERE ur.usuario_id = :uid
        """), {"uid": str(ctx.user_id)})).all()
        return MisPermisosOut(acceso_total=False, permisos=[r[0] for r in rows])

    # === Permisos (solo lectura — se pre-cargan) ===

    @router.get("/admin/permisos", response_model=list[PermisoOut])
    async def listar_permisos(
        session: AsyncSession = Depends(_get_session),
    ):
        rows = (await session.execute(text(
            "SELECT id, codigo, nombre, tipo, modulo FROM permiso ORDER BY modulo, tipo, codigo"
        ))).all()
        return [PermisoOut(id=r[0], codigo=r[1], nombre=r[2], tipo=r[3], modulo=r[4]) for r in rows]

    # === Roles CRUD ===

    @router.get("/admin/roles", response_model=list[RolOut])
    async def listar_roles(
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        roles = (await session.execute(text(
            "SELECT id, nombre, descripcion, activo FROM rol WHERE tenant_id = :tid ORDER BY nombre"
        ), {"tid": str(tenant_id)})).all()

        result = []
        for r in roles:
            perms = (await session.execute(text(
                "SELECT p.codigo FROM rol_permiso rp JOIN permiso p ON p.id = rp.permiso_id WHERE rp.rol_id = :rid"
            ), {"rid": str(r[0])})).all()
            result.append(RolOut(
                id=r[0], nombre=r[1], descripcion=r[2], activo=r[3],
                permisos=[p[0] for p in perms],
            ))
        return result

    @router.post("/admin/roles", response_model=RolOut, status_code=status.HTTP_201_CREATED)
    async def crear_rol(
        body: RolIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        rid = uuid4()
        await session.execute(text(
            "INSERT INTO rol (id, tenant_id, nombre, descripcion) VALUES (:id, :tid, :nombre, :desc)"
        ), {"id": str(rid), "tid": str(tenant_id), "nombre": body.nombre, "desc": body.descripcion})
        await session.commit()
        return RolOut(id=rid, nombre=body.nombre, descripcion=body.descripcion, activo=True, permisos=[])

    @router.put("/admin/roles/{rol_id}/permisos", response_model=RolOut)
    async def asignar_permisos(
        rol_id: UUID,
        body: AsignarPermisosIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        # Borrar permisos actuales
        await session.execute(text("DELETE FROM rol_permiso WHERE rol_id = :rid"), {"rid": str(rol_id)})
        # Insertar nuevos
        for pid in body.permiso_ids:
            await session.execute(text(
                "INSERT INTO rol_permiso (rol_id, permiso_id) VALUES (:rid, :pid) ON CONFLICT DO NOTHING"
            ), {"rid": str(rol_id), "pid": str(pid)})
        await session.commit()

        # Retornar rol actualizado
        r = (await session.execute(text(
            "SELECT id, nombre, descripcion, activo FROM rol WHERE id = :rid"
        ), {"rid": str(rol_id)})).first()
        if not r:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Rol no encontrado")
        perms = (await session.execute(text(
            "SELECT p.codigo FROM rol_permiso rp JOIN permiso p ON p.id = rp.permiso_id WHERE rp.rol_id = :rid"
        ), {"rid": str(rol_id)})).all()
        return RolOut(id=r[0], nombre=r[1], descripcion=r[2], activo=r[3], permisos=[p[0] for p in perms])

    @router.delete("/admin/roles/{rol_id}", status_code=status.HTTP_204_NO_CONTENT)
    async def eliminar_rol(
        rol_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        await session.execute(text("DELETE FROM rol_permiso WHERE rol_id = :rid"), {"rid": str(rol_id)})
        await session.execute(text("DELETE FROM usuario_rol WHERE rol_id = :rid"), {"rid": str(rol_id)})
        await session.execute(text("DELETE FROM rol WHERE id = :rid AND tenant_id = :tid"),
                            {"rid": str(rol_id), "tid": str(tenant_id)})
        await session.commit()

    # === Asignación usuario → roles ===

    @router.get("/admin/usuarios/{usuario_id}/roles", response_model=UsuarioRolesOut)
    async def roles_de_usuario(
        usuario_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        roles_rows = (await session.execute(text("""
            SELECT r.id, r.nombre, r.descripcion, r.activo
            FROM usuario_rol ur JOIN rol r ON r.id = ur.rol_id
            WHERE ur.usuario_id = :uid
        """), {"uid": str(usuario_id)})).all()

        roles = []
        for r in roles_rows:
            perms = (await session.execute(text(
                "SELECT p.codigo FROM rol_permiso rp JOIN permiso p ON p.id = rp.permiso_id WHERE rp.rol_id = :rid"
            ), {"rid": str(r[0])})).all()
            roles.append(RolOut(id=r[0], nombre=r[1], descripcion=r[2], activo=r[3], permisos=[p[0] for p in perms]))

        return UsuarioRolesOut(usuario_id=usuario_id, roles=roles)

    @router.put("/admin/usuarios/{usuario_id}/roles", response_model=UsuarioRolesOut)
    async def asignar_roles_a_usuario(
        usuario_id: UUID,
        body: AsignarRolesIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        # Borrar roles actuales
        await session.execute(text("DELETE FROM usuario_rol WHERE usuario_id = :uid"), {"uid": str(usuario_id)})
        # Insertar nuevos
        for rid in body.rol_ids:
            await session.execute(text(
                "INSERT INTO usuario_rol (usuario_id, rol_id) VALUES (:uid, :rid) ON CONFLICT DO NOTHING"
            ), {"uid": str(usuario_id), "rid": str(rid)})
        await session.commit()

        return await roles_de_usuario(usuario_id, session, tenant_id)

    return router


get_session_dependency = _get_session
