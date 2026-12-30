import { Component, ElementRef, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Navbar } from '../navbar/navbar';
import { PhotoModal } from '../photo-modal/photo-modal';

@Component({
  selector: 'app-home',
  imports: [Navbar, RouterOutlet, PhotoModal],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private main = viewChild.required<ElementRef<HTMLElement>>('main');

  // `<base href="/">` would turn a plain #main link into a page load
  skipToMain(event: Event) {
    event.preventDefault();
    this.main().nativeElement.focus();
  }
}
