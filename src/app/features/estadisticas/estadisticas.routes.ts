import { Routes } from '@angular/router';

import { EstadisticasPaginaComponent } from './paginas/estadisticas-pagina/estadisticas-pagina.component';

/** Estadísticas de contratos: las ven los tres roles (ADMIN, ABOGADO y VICERRECTOR). */
export const RUTAS_ESTADISTICAS: Routes = [{ path: '', component: EstadisticasPaginaComponent }];
