import type { OnboardingFormData } from '../types';
import { NavigationButtons } from './navigation-buttons';

interface StepBusinessInfoProps {
  formData: OnboardingFormData;
  setFormData: React.Dispatch<React.SetStateAction<OnboardingFormData>>;
  onNext: () => void;
}

export function StepBusinessInfo({ formData, setFormData, onNext }: StepBusinessInfoProps) {
  const generateSubdomain = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50);
  };

  const handleBusinessNameChange = (name: string) => {
    setFormData((prev) => ({
      ...prev,
      businessName: name,
      subdomain: prev.subdomain || generateSubdomain(name),
    }));
  };

  const canProceed = !!formData.businessName.trim();

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="businessName" className="block text-sm font-medium text-gray-700 mb-2">
          Business Name *
        </label>
        <input
          id="businessName"
          type="text"
          required
          value={formData.businessName}
          onChange={(e) => handleBusinessNameChange(e.target.value)}
          placeholder="e.g., Acme Hair Salon"
          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
        />
      </div>

      <div>
        <label htmlFor="subdomain" className="block text-sm font-medium text-gray-700 mb-2">
          Subdomain
        </label>
        <div className="flex items-center">
          <input
            id="subdomain"
            type="text"
            value={formData.subdomain}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, subdomain: e.target.value.toLowerCase() }))
            }
            placeholder="acme-salon"
            className="w-full px-4 py-3 border border-gray-200 rounded-l-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
          <span className="px-4 py-3 bg-gray-100 border border-l-0 border-gray-200 rounded-r-xl text-sm text-gray-500">
            .vecterai.com
          </span>
        </div>
        <p className="mt-1 text-xs text-gray-400">
          This will be your unique URL for the AI assistant
        </p>
      </div>

      <div>
        <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-2">
          Business Address (optional)
        </label>
        <input
          id="address"
          type="text"
          value={formData.address}
          onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
          placeholder="123 Main St, City, State ZIP"
          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
        />
      </div>

      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
          Business Email (optional)
        </label>
        <input
          id="email"
          type="email"
          value={formData.email}
          onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
          placeholder="hello@yourbusiness.com"
          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
        />
      </div>

      <div>
        <label htmlFor="website" className="block text-sm font-medium text-gray-700 mb-2">
          Website (optional)
        </label>
        <input
          id="website"
          type="url"
          value={formData.website}
          onChange={(e) => setFormData((prev) => ({ ...prev, website: e.target.value }))}
          placeholder="https://www.yourbusiness.com"
          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
        />
      </div>

      <div>
        <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700 mb-2">
          Business Phone (optional)
        </label>
        <input
          id="phoneNumber"
          type="tel"
          value={formData.phoneNumber}
          onChange={(e) => setFormData((prev) => ({ ...prev, phoneNumber: e.target.value }))}
          placeholder="+1 (555) 123-4567"
          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
        />
      </div>

      <div>
        <label htmlFor="transferNumber" className="block text-sm font-medium text-gray-700 mb-2">
          Fallback/Transfer Number (optional)
        </label>
        <input
          id="transferNumber"
          type="tel"
          value={formData.transferNumber}
          onChange={(e) => setFormData((prev) => ({ ...prev, transferNumber: e.target.value }))}
          placeholder="+1 (555) 987-6543"
          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
        />
        <p className="mt-1 text-xs text-gray-400">
          AI will transfer calls here when a human is needed
        </p>
      </div>

      <div>
        <label htmlFor="timezone" className="block text-sm font-medium text-gray-700 mb-2">
          Timezone
        </label>
        <select
          id="timezone"
          value={formData.timezone}
          onChange={(e) => setFormData((prev) => ({ ...prev, timezone: e.target.value }))}
          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-white"
        >
          <option value="">Select timezone...</option>
          <option value="America/New_York">Eastern Time (US & Canada)</option>
          <option value="America/Chicago">Central Time (US & Canada)</option>
          <option value="America/Denver">Mountain Time (US & Canada)</option>
          <option value="America/Los_Angeles">Pacific Time (US & Canada)</option>
          <option value="America/Anchorage">Alaska</option>
          <option value="Pacific/Honolulu">Hawaii</option>
          <option value="Europe/London">London (GMT)</option>
          <option value="Europe/Berlin">Berlin (CET)</option>
          <option value="Europe/Paris">Paris (CET)</option>
          <option value="Europe/Zurich">Zurich (CET)</option>
          <option value="Europe/Vienna">Vienna (CET)</option>
          <option value="Asia/Tokyo">Tokyo (JST)</option>
          <option value="Asia/Shanghai">Shanghai (CST)</option>
          <option value="Australia/Sydney">Sydney (AEST)</option>
        </select>
      </div>

      {/* Business Hours */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">
          Business Hours
        </label>
        <div className="space-y-2">
          {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(
            (day) => {
              const hours = formData.businessHours?.[day];
              const isOpen = !!hours;
              return (
                <div key={day} className="flex items-center gap-3">
                  <label className="flex items-center gap-2 w-28 text-sm text-gray-700 capitalize">
                    <input
                      type="checkbox"
                      checked={isOpen}
                      onChange={(e) => {
                        setFormData((prev) => {
                          const bh = { ...(prev.businessHours || {}) };
                          if (e.target.checked) {
                            bh[day] = { open: '09:00', close: '17:00' };
                          } else {
                            delete bh[day];
                          }
                          return { ...prev, businessHours: bh };
                        });
                      }}
                      className="rounded border-gray-300 text-primary focus:ring-primary/20"
                    />
                    {day}
                  </label>
                  {isOpen && (
                    <div className="flex items-center gap-2 text-sm">
                      <input
                        type="time"
                        value={hours.open}
                        onChange={(e) => {
                          setFormData((prev) => {
                            const bh = { ...(prev.businessHours || {}) };
                            bh[day] = { ...bh[day], open: e.target.value };
                            return { ...prev, businessHours: bh };
                          });
                        }}
                        className="px-2 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                      <span className="text-gray-400">to</span>
                      <input
                        type="time"
                        value={hours.close}
                        onChange={(e) => {
                          setFormData((prev) => {
                            const bh = { ...(prev.businessHours || {}) };
                            bh[day] = { ...bh[day], close: e.target.value };
                            return { ...prev, businessHours: bh };
                          });
                        }}
                        className="px-2 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                    </div>
                  )}
                  {!isOpen && (
                    <span className="text-sm text-gray-400">Closed</span>
                  )}
                </div>
              );
            },
          )}
        </div>
      </div>

      <NavigationButtons
        onNext={onNext}
        nextDisabled={!canProceed}
        showBack={false}
      />
    </div>
  );
}
