import React from 'react';
import { Database, BarChart3 } from 'lucide-react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { log } from '../../utils/eventLog';

const STEPS = [
  { id: 1, labelKey: 'dataPrep', icon: Database },
  { id: 3, labelKey: 'visualize', icon: BarChart3 },
];

/** 步骤条：始终基于 URL。在首页 / 时高亮当前 step，点击跳转 /?step=N；在其它页点击跳转首页对应 step */
export default function StepIndicator() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const isMainPage = location.pathname === '/' || location.pathname === '';
  const currentStep = isMainPage ? (Number(searchParams.get('step')) || 1) : 0;

  const handleStepClick = (step) => {
    log('step_click', { step_id: step.id, step_label: step.labelKey });
    navigate(`/?step=${step.id}`, { replace: false });
  };

  const theme = {
    active: 'bg-indigo-600 text-white ring-2 ring-indigo-600/20',
    textActive: 'text-indigo-600 font-semibold',
  };

  return (
    <div className="flex items-center justify-end flex-1 pt-2 mr-4">
      <nav className="flex items-center gap-6">
        {STEPS.map((step) => {
          const isActive = currentStep > 0 && step.id === currentStep;
          const Icon = step.icon;

          return (
            <div key={step.id}>
              <div
                onClick={() => handleStepClick(step)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md transition-all cursor-pointer group"
              >
                <div className={`
                  w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-300
                  ${isActive ? theme.active :
                    'bg-gray-100 text-gray-400 group-hover:bg-gray-200'}
                `}>
                  <Icon size={20} />
                </div>

                <span className={`text-sm transition-colors ${
                  isActive ? theme.textActive :
                  'text-gray-500 group-hover:text-gray-700'
                }`}>
                  {t(`steps.${step.labelKey}`)}
                </span>
              </div>
            </div>
          );
        })}
      </nav>
    </div>
  );
}