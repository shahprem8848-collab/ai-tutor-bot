"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";

type PlanInfo = {
  name: string;
  price: number;
  description: string;
  limits: { maxCourses: number; maxStudents: number };
};

type BillingData = {
  currentTier: string;
  planStatus: string;
  usage: { courses: number; students: number };
  limits: { maxCourses: number; maxStudents: number };
  tiers: Record<string, PlanInfo>;
};

const TIER_ORDER = ["free", "pro", "enterprise"];

export function BillingClient() {
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const initialFetchRef = useRef(false);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/billing/create-checkout");
      const result = await res.json();
      setData(result);
    } catch (err) {
      console.error("Failed to fetch billing data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialFetchRef.current) {
      initialFetchRef.current = true;
      fetchData();
    }
  }, [fetchData]);

  const handleUpgrade = async (tier: string) => {
    if (tier === data?.currentTier) return;

    setProcessing(tier);
    setMessage(null);

    try {
      const res = await fetch("/api/billing/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier }),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error ?? "Failed to update plan");
      }

      // If simulating payment (prototype), follow the checkout URL
      if (result.simulatePayment && result.checkoutUrl) {
        // Simulate completing the payment
        await fetch(result.checkoutUrl);
        setMessage({ type: "success", text: `Successfully upgraded to ${result.tier} plan!` });
      } else {
        setMessage({ type: "success", text: result.message ?? "Plan updated successfully!" });
      }

      fetchData(); // Refresh data
    } catch (err) {
      setMessage({ type: "error", text: (err as Error).message ?? "Something went wrong" });
    } finally {
      setProcessing(null);
    }
  };

  if (loading) {
    return (
      <div className="p-8 max-w-6xl mx-auto">
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Loading billing information...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-8 max-w-6xl mx-auto">
        <Card className="p-8 text-center text-muted-foreground">
          <p>Failed to load billing information.</p>
          <Button onClick={fetchData} className="mt-4">
            Retry
          </Button>
        </Card>
      </div>
    );
  }

  const { currentTier, usage, limits, tiers } = data;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Billing & Plans</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage your subscription and view usage
        </p>
      </div>

      {message && (
        <Card
          className={`p-4 ${
            message.type === "success"
              ? "bg-green-50 text-green-800 border-green-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          {message.text}
        </Card>
      )}

      {/* Current Usage */}
      <Card className="p-6">
        <h2 className="font-medium mb-4">Current Usage</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm text-muted-foreground">Courses</p>
            <p className="text-2xl font-bold mt-1">
              {usage.courses}
              {limits.maxCourses > 0 && (
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  / {limits.maxCourses}
                </span>
              )}
              {limits.maxCourses < 0 && (
                <span className="text-sm font-normal text-muted-foreground"> / unlimited</span>
              )}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Students</p>
            <p className="text-2xl font-bold mt-1">
              {usage.students}
              {limits.maxStudents > 0 && (
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  / {limits.maxStudents}
                </span>
              )}
              {limits.maxStudents < 0 && (
                <span className="text-sm font-normal text-muted-foreground"> / unlimited</span>
              )}
            </p>
          </div>
        </div>
        <div className="mt-4">
          <Badge variant={currentTier === "free" ? "secondary" : "default"}>
            Current Plan: {tiers[currentTier]?.name ?? "Free"}
          </Badge>
        </div>
      </Card>

      {/* Plan Options */}
      <div className="grid gap-6 md:grid-cols-3">
        {TIER_ORDER.map((tierKey) => {
          const tier = tiers[tierKey];
          const isCurrent = tierKey === currentTier;
          const isHigher = TIER_ORDER.indexOf(tierKey) > TIER_ORDER.indexOf(currentTier);

          return (
            <Card
              key={tierKey}
              className={`p-6 flex flex-col ${
                isCurrent ? "ring-2 ring-primary" : ""
              }`}
            >
              <div className="mb-4">
                <h3 className="text-lg font-semibold">{tier.name}</h3>
                <p className="text-3xl font-bold mt-2">
                  ${tier.price}
                  <span className="text-sm font-normal text-muted-foreground">/month</span>
                </p>
                <p className="text-sm text-muted-foreground mt-2">{tier.description}</p>
              </div>

              <ul className="space-y-2 mb-6 flex-1">
                <li className="flex items-center text-sm">
                  <Check className="w-4 h-4 mr-2 text-green-600" />
                  {tier.limits.maxCourses < 0
                    ? "Unlimited courses"
                    : `Up to ${tier.limits.maxCourses} courses`}
                </li>
                <li className="flex items-center text-sm">
                  <Check className="w-4 h-4 mr-2 text-green-600" />
                  {tier.limits.maxStudents < 0
                    ? "Unlimited students"
                    : `Up to ${tier.limits.maxStudents} students`}
                </li>
              </ul>

              {isCurrent ? (
                <Button variant="outline" className="w-full" disabled>
                  Current Plan
                </Button>
              ) : (
                <Button
                  className="w-full"
                  onClick={() => handleUpgrade(tierKey)}
                  disabled={processing !== null}
                >
                  {processing === tierKey ? "Processing..." : isHigher ? "Upgrade" : "Downgrade"}
                </Button>
              )}
            </Card>
          );
        })}
      </div>

      {/* Manual Invoicing */}
      <Card className="p-6">
        <h2 className="font-medium mb-2">Need a custom plan?</h2>
        <p className="text-sm text-muted-foreground mb-4">
          For enterprise needs, custom pricing, or manual invoicing, contact us at{" "}
          <a href="mailto:billing@aitutorbot.com" className="text-primary underline">
            billing@aitutorbot.com
          </a>
        </p>
        <a
          href="mailto:billing@aitutorbot.com"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2"
        >
          Contact Sales
        </a>
      </Card>
    </div>
  );
}