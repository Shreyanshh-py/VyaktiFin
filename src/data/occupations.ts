export interface OccupationOption {
  value: string;
  label: string;
  employmentType: "salaried" | "self_employed" | "small_business";
}

export const OCCUPATION_OPTIONS: OccupationOption[] = [
  { value: "Software & IT Professional", label: "Software & IT Professional", employmentType: "salaried" },
  { value: "Government / Public Sector Employee", label: "Government / Public Sector Employee", employmentType: "salaried" },
  { value: "Banking & Financial Services", label: "Banking & Financial Services", employmentType: "salaried" },
  { value: "Healthcare / Doctor / Nurse", label: "Healthcare / Doctor / Nurse", employmentType: "salaried" },
  { value: "Teacher / Educator / Professor", label: "Teacher / Educator / Professor", employmentType: "salaried" },
  { value: "Engineering / Manufacturing", label: "Engineering / Manufacturing", employmentType: "salaried" },
  { value: "Sales & Marketing Professional", label: "Sales & Marketing Professional", employmentType: "salaried" },
  { value: "Operations & Logistics", label: "Operations & Logistics", employmentType: "salaried" },
  { value: "Accountant / CA / Finance", label: "Accountant / CA / Finance", employmentType: "self_employed" },
  { value: "Freelancer / Consultant / Designer", label: "Freelancer / Consultant / Designer", employmentType: "self_employed" },
  { value: "Retail Shop / Boutique Owner", label: "Retail Shop / Boutique Owner", employmentType: "small_business" },
  { value: "Trader / Wholesaler / Distributor", label: "Trader / Wholesaler / Distributor", employmentType: "small_business" },
  { value: "Small Business / MSME Owner", label: "Small Business / MSME Owner", employmentType: "small_business" },
  { value: "Agriculture & Allied Business", label: "Agriculture & Allied Business", employmentType: "self_employed" },
  { value: "Student", label: "Student", employmentType: "salaried" },
  { value: "Homemaker", label: "Homemaker", employmentType: "salaried" },
  { value: "Retired", label: "Retired", employmentType: "salaried" },
  { value: "Other", label: "Other", employmentType: "salaried" },
];

export interface GoalOption {
  value: string;
  label: string;
  category: "emergency" | "long_term" | "education" | "business" | "home" | "family";
  description: string;
}

export const GOAL_OPTIONS: GoalOption[] = [
  { value: "Emergency Savings Buffer", label: "Emergency savings buffer", category: "emergency", description: "Keep 3–6 months of essentials ready." },
  { value: "Home Purchase / Down Payment", label: "Home purchase or down payment", category: "home", description: "Build steadily toward housing equity." },
  { value: "Higher Education & Upskilling", label: "Education or upskilling", category: "education", description: "Plan tuition, courses, or family schooling." },
  { value: "Business Expansion & Working Capital", label: "Business continuity & growth", category: "business", description: "Smooth supplier cycles and inventory needs." },
  { value: "Family Health & Security Fund", label: "Family health & protection fund", category: "family", description: "Dedicated reserve for medical or family care." },
  { value: "Long-term Wealth Building", label: "Long-term wealth building", category: "long_term", description: "Consistent monthly compounding over years." },
];
