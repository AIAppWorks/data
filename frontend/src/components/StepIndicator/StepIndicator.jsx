import React from 'react';
import { Check, ChevronRight, Database, BarChart3, Send, SearchCode } from 'lucide-react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { log } from '../../utils/eventLog';

const STEPS = [
  { id: 1, labelKey: 'dataPrep', icon: Database },
  { id: 2, labelKey: 'insight', icon: SearchCode },
  { id: 3, labelKey: 'visualize', icon: BarChart3 },
  { id: 4, labelKey: 'marketing', icon: Send },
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
    active: 'bg-[#0891b2] text-white ring-2 ring-[#0891b2]/20',
    completed: 'bg-cyan-100 text-[#0891b2]',
    textActive: 'text-[#0891b2] font-bold',
    lineActive: 'bg-[#0891b2]',
    lineInactive: 'bg-gray-200'
  };

  return (
    <div className="flex items-center justify-end flex-1 pt-2 mr-4">
      <nav className="flex items-center">
        {STEPS.map((step, index) => {
          const isActive = currentStep > 0 && step.id === currentStep;
          const isCompleted = currentStep > 0 && step.id < currentStep;
          const Icon = step.icon;

          return (
            <div key={step.id} className="flex items-center">
              <div
                onClick={() => handleStepClick(step)}
                className="flex items-center px-2 py-1.5 rounded-md transition-all cursor-pointer group"
              >
                <div className={`
                  w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-300
                  ${isActive ? theme.active :
                    isCompleted ? theme.completed :
                    'bg-gray-100 text-gray-400 group-hover:bg-gray-200'}
                `}>
                  {isCompleted
                    ? <Check size={24} strokeWidth={3} />
                    : <Icon size={20} />}
                </div>

                <span className={`ml-3 text-sm transition-colors ${
                  isActive ? theme.textActive :
                  'text-gray-500 group-hover:text-gray-700'
                }`}>
                  {t(`steps.${step.labelKey}`)}
                </span>
              </div>

              {index < STEPS.length - 1 && (
                <div className="flex items-center mx-1">
                  <div className={`h-[2px] w-4 rounded-full ${
                    isCompleted ? theme.lineActive : theme.lineInactive
                  }`} />
                  <ChevronRight
                    size={16}
                    className={`-ml-1 ${
                      isCompleted ? 'text-[#0891b2]' : 'text-gray-300'
                    }`}
                  />
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
}