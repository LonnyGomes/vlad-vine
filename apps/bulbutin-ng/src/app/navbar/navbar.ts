import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { ImageFeed } from '../services/image-feed';

@Component({
  selector: 'app-navbar',
  imports: [Icon, RouterLink],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class Navbar {
  protected uploadUrl = inject(ImageFeed).uploadUrl;
}
