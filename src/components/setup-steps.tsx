import { Icon } from "./ui";

export function SetupSteps({ step }: { step: 1 | 2 }) {
  return (
    <div className="where">
      <div className="wrap">
        <ol className="sofar" aria-label="Setup steps">
          <li aria-current={step === 1 ? "step" : undefined}>
            {step === 2 && <Icon name="check" />}1. Your organization
          </li>
          <li aria-current={step === 2 ? "step" : undefined}>2. First meeting</li>
        </ol>
      </div>
    </div>
  );
}
