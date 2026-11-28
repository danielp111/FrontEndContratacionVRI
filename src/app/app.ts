import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { NotificacionesComponent } from '@core/notificaciones/notificaciones.component';

@Component({
  imports: [RouterOutlet, NotificacionesComponent],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {}
