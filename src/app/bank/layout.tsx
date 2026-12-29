import { BankShell } from "@/components/layout/bank-shell";

export default function BankLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <BankShell>{children}</BankShell>;
}
