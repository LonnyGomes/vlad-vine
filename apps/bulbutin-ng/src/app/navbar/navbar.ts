import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { ImageFeed } from '../services/image-feed';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, DecimalPipe, DatePipe],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class Navbar {
  private imageFeed = inject(ImageFeed);
  readonly uploadUrl = this.imageFeed.uploadUrl;
  readonly reading = this.imageFeed.readingStop;
}
