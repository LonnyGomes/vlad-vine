import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ScrollMemory } from './services/scroll-memory';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
})
export class App {
  constructor() {
    inject(ScrollMemory).start();
  }
}
