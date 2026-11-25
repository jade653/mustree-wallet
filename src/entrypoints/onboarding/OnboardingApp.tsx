import { Redirect, Routes } from '@/router';
import { CreateWalletFlow, ImportWalletFlow, OnboardingLayout, OnboardingStart } from '@/screens/onboarding/OnboardingScreens';

export function OnboardingApp() {
  return (
    <OnboardingLayout>
      <Routes
        routes={[
          { path: '/', render: () => <OnboardingStart /> },
          { path: '/create', render: () => <CreateWalletFlow /> },
          { path: '/import', render: () => <ImportWalletFlow /> },
        ]}
        fallback={<Redirect to="/" />}
      />
    </OnboardingLayout>
  );
}
