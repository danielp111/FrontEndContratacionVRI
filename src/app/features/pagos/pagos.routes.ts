import { Routes } from '@angular/router';

import { PagosContratoComponent } from './paginas/pagos-contrato/pagos-contrato.component';
import { PagosListadoComponent } from './paginas/pagos-listado/pagos-listado.component';

/** Pagos de los contratos (solo ADMIN): elegir el contrato y registrar sus pagos. */
export const RUTAS_PAGOS: Routes = [
  { path: '', component: PagosListadoComponent },
  { path: ':contratoId', component: PagosContratoComponent },
];
