import {
  CheckoutEventNames,
  initializePaddle,
} from '@paddle/paddle-js';
import type { Paddle, PaddleEventData } from '@paddle/paddle-js';
import { supabase } from './supabase';
import type { SubscriptionOffering, SubscriptionPlan } from './revenuecat';

const clientToken = process.env.EXPO_PUBLIC_PADDLE_CLIENT_TOKEN?.trim() ?? '';
const environment = process.env.EXPO_PUBLIC_PADDLE_ENVIRONMENT === 'sandbox' ? 'sandbox' : 'production';
const prices = {
  monthly: process.env.EXPO_PUBLIC_PADDLE_MONTHLY_PRICE_ID?.trim() ?? '',
  yearly: process.env.EXPO_PUBLIC_PADDLE_YEARLY_PRICE_ID?.trim() ?? '',
};

let paddlePromise: Promise<Paddle | undefined> | null = null;
let activeCheckout: { resolve: (purchased: boolean) => void; reject: (error: Error) => void } | null = null;

function onPaddleEvent(event: PaddleEventData): void {
  if (!activeCheckout) return;

  if (event.name === CheckoutEventNames.CHECKOUT_COMPLETED) {
    activeCheckout.resolve(true);
    activeCheckout = null;
  } else if (event.name === CheckoutEventNames.CHECKOUT_CLOSED) {
    activeCheckout.resolve(false);
    activeCheckout = null;
  } else if (event.name === CheckoutEventNames.CHECKOUT_ERROR) {
    activeCheckout.reject(new Error(event.detail || 'Paddle checkout encountered an error.'));
    activeCheckout = null;
  }
}

async function getPaddle(): Promise<Paddle> {
  if (!clientToken) {
    throw new Error('Set EXPO_PUBLIC_PADDLE_CLIENT_TOKEN to enable Paddle web checkout.');
  }

  if (!paddlePromise) {
    paddlePromise = initializePaddle({
      token: clientToken,
      environment,
      eventCallback: onPaddleEvent,
      checkout: { settings: { displayMode: 'overlay', theme: 'dark' } },
    }).catch((error: unknown) => {
      paddlePromise = null;
      throw error;
    });
  }

  const paddle = await paddlePromise;
  if (!paddle) throw new Error('Paddle checkout could not initialize. Check your client token and network connection.');
  return paddle;
}

function configuredPrices(): Array<{ id: 'monthly' | 'yearly'; priceId: string }> {
  if (prices.monthly && prices.monthly === prices.yearly) {
    throw new Error('Configure distinct Paddle price IDs for the monthly and yearly plans.');
  }
  const plans = (Object.keys(prices) as Array<keyof typeof prices>)
    .map((id) => ({ id, priceId: prices[id] }))
    .filter((plan): plan is { id: 'monthly' | 'yearly'; priceId: string } => Boolean(plan.priceId));
  if (plans.length === 0) {
    throw new Error('Set EXPO_PUBLIC_PADDLE_MONTHLY_PRICE_ID and/or EXPO_PUBLIC_PADDLE_YEARLY_PRICE_ID.');
  }
  return plans;
}

function planDescription(planId: 'monthly' | 'yearly', frequency: number, interval: string): string {
  if (interval === 'month' && frequency === 1) return 'Billed monthly';
  if (interval === 'year' && frequency === 1) return 'Billed yearly';
  return planId === 'monthly' ? 'Monthly Cadence Pro subscription' : 'Yearly Cadence Pro subscription';
}

export async function getPaddleOffering(userId: string): Promise<SubscriptionOffering> {
  if (!userId || userId === 'guest') {
    throw new Error('Sign in to a Cadence account before viewing subscription plans.');
  }
  const paddle = await getPaddle();
  const configured = configuredPrices();
  const plans: SubscriptionPlan[] = await Promise.all(configured.map(async ({ id, priceId }) => {
    const preview = await paddle.PricePreview({ items: [{ priceId, quantity: 1 }] });
    const item = preview.data.details.lineItems[0];
    if (!item) throw new Error(`Paddle did not return a price preview for the ${id} plan.`);
    const billingCycle = item.price.billingCycle;
    return {
      id,
      title: item.product.name,
      description: billingCycle
        ? planDescription(id, billingCycle.frequency, billingCycle.interval)
        : 'Cadence Pro subscription',
      price: item.formattedTotals.total,
    };
  }));
  return { plans, isPro: false };
}

async function createCheckoutClaim(): Promise<{ userId: string; claim: string; signature: string }> {
  if (!supabase) throw new Error('Supabase must be configured to link Paddle purchases to your Cadence account.');
  const { data, error } = await supabase.functions.invoke('create-paddle-checkout-token', { body: {} });
  if (error) {
    console.error('[billing] failed to prepare Paddle checkout:', error);
    throw new Error('Could not securely prepare checkout for this Cadence account. Please try again.');
  }
  if (
    !data
    || typeof data.userId !== 'string'
    || typeof data.claim !== 'string'
    || typeof data.signature !== 'string'
  ) {
    throw new Error('The server returned an invalid Paddle checkout token.');
  }
  return data as { userId: string; claim: string; signature: string };
}

export async function purchasePaddlePlan(
  userId: string,
  planId: string,
  email?: string,
): Promise<boolean> {
  const selected = configuredPrices().find((plan) => plan.id === planId);
  if (!selected) throw new Error('That Paddle plan is not configured. Reload the plans and try again.');
  const [paddle, claim] = await Promise.all([getPaddle(), createCheckoutClaim()]);
  if (claim.userId !== userId) throw new Error('The signed-in account changed. Reload the page before checking out.');
  if (activeCheckout) throw new Error('A Paddle checkout is already open.');

  return new Promise<boolean>((resolve, reject) => {
    activeCheckout = { resolve, reject };
    try {
      paddle.Checkout.open({
        items: [{ priceId: selected.priceId, quantity: 1 }],
        ...(email ? { customer: { email } } : {}),
        customData: {
          cadence_user_id: claim.userId,
          cadence_checkout_claim: claim.claim,
          cadence_checkout_signature: claim.signature,
        },
        settings: { displayMode: 'overlay', theme: 'dark' },
      });
    } catch (error) {
      activeCheckout = null;
      reject(error instanceof Error ? error : new Error('Could not open Paddle checkout.'));
    }
  });
}
