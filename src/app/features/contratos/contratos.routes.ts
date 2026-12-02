import { inject } from '@angular/core';
import { Routes } from '@angular/router';

import { AuthService } from '@core/autenticacion/auth.service';
import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';

import { ContratosPaginaComponent } from './paginas/contratos-pagina/contratos-pagina.component';

/** canMatch corre antes que los guardias de sesión: AuthService restaura la sesión al construirse. */
const esAdmin = () => {
  inject(AuthService);
  return inject(UsuarioActualService).tieneRol('ADMIN');
};

/**
 * El administrador tiene su propia versión de los contratos (`contratos-admin`). La del abogado y la
 * del vicerrector se harán aparte; mientras tanto ven la página informativa.
 */
export const RUTAS_CONTRATOS: Routes = [
  {
    path: '',
    canMatch: [esAdmin],
    loadChildren: () => import('./contratos-admin/contratos-admin.routes').then((m) => m.RUTAS_CONTRATOS_ADMIN),
  },
  { path: '', component: ContratosPaginaComponent },
];
