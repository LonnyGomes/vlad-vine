import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from '../icon/icon';

/** Previous / position / next. The map and the photo view share it, so stepping looks and works the same. */
@Component({
  selector: 'app-pager',
  imports: [Icon],
  templateUrl: './pager.html',
  styleUrl: './pager.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pager {
  /** Zero-based position, or -1 when nothing is selected yet. */
  index = input.required<number>();
  total = input.required<number>();
  previous = output<void>();
  next = output<void>();
}
