"use client";
import { LandingNav } from "@/components/landing/landing-nav";
import { HeroSection } from "@/components/landing/hero-section";
import { LandingTicker } from "@/components/landing/landing-ticker";
import { FeatureShowcase } from "@/components/landing/feature-showcase";
import { LiveDemoWidget } from "@/components/landing/live-demo-widget";
import { SocialProof } from "@/components/landing/social-proof";
import { Footer } from "@/components/landing/footer";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <LandingNav />
      <HeroSection />
      <LandingTicker />
      <section id="features">
        <FeatureShowcase />
      </section>
      <section id="demo">
        <LiveDemoWidget />
      </section>
      <SocialProof />
      <Footer />
    </div>
  );
}
