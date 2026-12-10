import { Routes } from '@angular/router';

import { SireciAyudaComponent } from './paginas/sireci-ayuda/sireci-ayuda.component';
import { SireciDetalleComponent } from './paginas/sireci-detalle/sireci-detalle.component';
import { SireciPeriodosComponent } from './paginas/sireci-periodos/sireci-periodos.component';

/**
 * Reportes (ADMIN y VICERRECTOR). Por ahora solo el SIRECI F5.2; el consolidado anual y la lista de
 * chequeo SECOP vendrán después, y entonces "Reportes" tendrá su propia página de entrada.
 */
export const RUTAS_REPORTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'sireci' },
  { path: 'sireci', component: SireciPeriodosComponent },
  { path: 'sireci/ayuda', component: SireciAyudaComponent },
  { path: 'sireci/:anio/:mes', component: SireciDetalleComponent },
];
