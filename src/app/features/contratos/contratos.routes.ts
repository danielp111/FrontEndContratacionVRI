import { inject } from '@angular/core';
import { Routes } from '@angular/router';

import { AuthService } from '@core/autenticacion/auth.service';
import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';

import { ContratosPaginaComponent } from './paginas/contratos-pagina/contratos-pagina.component';

/** canMatch corre antes que los guardias de sesión: AuthService restaura la sesión al construirse. */
const conRol = (rol: Rol) => () => {
  inject(AuthService);
  return inject(UsuarioActualService).tieneRol(rol);
};

/**
 * Cada rol tiene sus rutas de contratos (`contratos-admin`, `contratos-abogado`); las páginas del
 * listado y del expediente son compartidas (`paginas/`) y se ajustan al rol. La del vicerrector se
 * hará aparte; mientras tanto ve la página informativa.
 */
export const RUTAS_CONTRATOS: Routes = [
  {
    path: '',
    canMatch: [conRol('ADMIN')],
    loadChildren: () => import('./contratos-admin/contratos-admin.routes').then((m) => m.RUTAS_CONTRATOS_ADMIN),
  },
  {
    path: '',
    canMatch: [conRol('ABOGADO')],
    loadChildren: () => import('./contratos-abogado/contratos-abogado.routes').then((m) => m.RUTAS_CONTRATOS_ABOGADO),
  },
  { path: '', component: ContratosPaginaComponent },
];
