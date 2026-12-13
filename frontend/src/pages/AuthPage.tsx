import { AnimatedAuthPortal } from '../components/AnimatedAuthPortal';
import { useAuth } from '../context/useAuth';

interface AuthPageProps {
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function AuthPage({ onNavigate, onToast }: AuthPageProps) {
  const { loginAsCustomer, registerCustomerAccount } = useAuth();

  return (
    <AnimatedAuthPortal
      portalType="customer"
      onLogin={async (email, password) => {
        await loginAsCustomer(email, password);
        onToast('success', 'Signed in successfully.');
        onNavigate('/events');
      }}
      onRegister={async (payload) => {
        await registerCustomerAccount(payload);
        onToast('success', 'Welcome to StagePass! Your account is ready.');
        onNavigate('/events');
      }}
      onSwitchPortal={() => onNavigate('/admin/auth')}
    />
  );
}
