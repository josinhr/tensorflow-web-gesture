import { Injectable } from '@angular/core';
import { Subject, Subscription, filter } from 'rxjs';
import {
  Direction,
  GeneralSubscriber,
  Gesture,
  Subscribers,
} from '../../shared/types';

@Injectable({ providedIn: 'root' })
export class SubscribersManagementService {
  private readonly classSubscribers = new Map<unknown, Subscription[]>();
  readonly swipe$ = new Subject<Direction>();
  readonly gesture$ = new Subject<Gesture>();

  readonly subscribers: Subscribers = {
    right$: this.swipe$.pipe(filter((value) => value === 'right')),
    left$: this.swipe$.pipe(filter((value) => value === 'left')),
    up$: this.swipe$.pipe(filter((value) => value === 'up')),
    down$: this.swipe$.pipe(filter((value) => value === 'down')),
    ok$: this.gesture$.pipe(filter((value) => value === 'thumbs_up')),
    cero$: this.gesture$.pipe(filter((value) => value === 'cero')),
    victory$: this.gesture$.pipe(filter((value) => value === 'victory')),
    one$: this.gesture$.pipe(filter((value) => value === 'one_finger')),
  };

  public addSubscriber(interested: unknown, subscriber: Subscription): void {
    const existing = this.classSubscribers.get(interested);
    if (existing) {
      existing.push(subscriber);
    } else {
      this.classSubscribers.set(interested, [subscriber]);
    }
  }

  public unsubscribe(interested: unknown): void {
    const subscriptions = this.classSubscribers.get(interested);
    if (!subscriptions) {
      return;
    }
    for (const subscription of subscriptions) {
      subscription.unsubscribe();
    }
    this.classSubscribers.delete(interested);
  }

  public getMovementSubscribersArray(): GeneralSubscriber[] {
    return [
      { name: 'right', subscriber: this.subscribers.right$ },
      { name: 'left', subscriber: this.subscribers.left$ },
      { name: 'up', subscriber: this.subscribers.up$ },
      { name: 'down', subscriber: this.subscribers.down$ },
    ];
  }

  public getPoseSubscribersArray(): GeneralSubscriber[] {
    return [
      { name: 'cero', subscriber: this.subscribers.cero$ },
      { name: 'victory', subscriber: this.subscribers.victory$ },
      { name: 'one', subscriber: this.subscribers.one$ },
      { name: 'ok', subscriber: this.subscribers.ok$ },
    ];
  }

  public getAllSubscribersArray(): GeneralSubscriber[] {
    return [
      ...this.getMovementSubscribersArray(),
      ...this.getPoseSubscribersArray(),
    ];
  }
}
