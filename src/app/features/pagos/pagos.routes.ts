import { Routes } from '@angular/router';

import { PagosContratoComponent } from './paginas/pagos-contrato/pagos-contrato.component';
import { PagosListadoComponent } from './paginas/pagos-listado/pagos-listado.component';

/** Pagos de los contratos: el ADMIN elige el contrato y registra sus pagos; el abogado consulta los de los suyos. */
export const RUTAS_PAGOS: Routes = [
  { path: '', component: PagosListadoComponent },
  { path: ':contratoId', component: PagosContratoComponent },
];
