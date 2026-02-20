'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

interface TenantPreviewData {
  tenantId: string;
  businessName: string;
  industryId: string | null;
  phoneNumber: string | null;
  language: string | null;
  tone: string | null;
  greeting: string | null;
  businessHours: Record<string, { open: string; close: string }> | null;
  services: Array<{ id: string; name: string; duration: number; price: number }>;
  staffCount: number;
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  de: 'German',
  es: 'Spanish',
};

const DAY_LABELS: Record<string, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
};

function PreviewPageFallback() {
  return (
    <div className="space-y-6">
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-1/3 mb-4" />
        <div className="h-4 bg-gray-200 rounded w-2/3 mb-2" />
        <div className="h-4 bg-gray-200 rounded w-1/2" />
      </div>
      <div className="animate-pulse bg-white rounded-lg p-6">
        <div className="space-y-4">
          <div className="h-4 bg-gray-200 rounded w-1/2" />
          <div className="h-4 bg-gray-200 rounded w-3/4" />
          <div className="h-4 bg-gray-200 rounded w-2/3" />
        </div>
      </div>
    </div>
  );
}

export default function PreviewPage() {
  return (
    <Suspense fallback={<PreviewPageFallback />}>
      <PreviewPageContent />
    </Suspense>
  );
}

function PreviewPageContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [data, setData] = useState<TenantPreviewData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedbackSent, setFeedbackSent] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('No preview token provided');
      setIsLoading(false);
      return;
    }

    const fetchPreview = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
        const response = await fetch(`${apiUrl}/api/preview/${token}`);

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.message || 'Invalid or expired preview link');
        }

        const previewData = await response.json();
        setData(previewData);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load preview');
      } finally {
        setIsLoading(false);
      }
    };

    fetchPreview();
  }, [token]);

  const handleFeedback = (approved: boolean) => {
    // In a full implementation this would send an email to the admin
    setFeedbackSent(true);
    if (approved) {
      alert('Thank you! We will notify the team that you approved the setup.');
    } else {
      alert('Thank you! We will notify the team about your change request.');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4" />
          <div className="h-4 bg-gray-200 rounded w-2/3 mb-2" />
          <div className="h-4 bg-gray-200 rounded w-1/2" />
        </div>
        <div className="animate-pulse bg-white rounded-lg p-6">
          <div className="space-y-4">
            <div className="h-4 bg-gray-200 rounded w-1/2" />
            <div className="h-4 bg-gray-200 rounded w-3/4" />
            <div className="h-4 bg-gray-200 rounded w-2/3" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="text-center py-12">
        <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-lg inline-block">
          <h2 className="font-semibold text-lg mb-1">Preview Unavailable</h2>
          <p>{error || 'Unable to load preview data'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">{data.businessName}</h1>
        <p className="text-gray-500 mt-1">
          Here is a preview of your business setup on VecteraAI. Please review and let us know if everything looks good.
        </p>
      </div>

      {/* Business Overview */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Business Details</h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-gray-500">Industry</p>
            <p className="font-medium capitalize">{data.industryId || 'Not specified'}</p>
          </div>
          <div>
            <p className="text-gray-500">Phone Number</p>
            <p className="font-medium">{data.phoneNumber || 'Not assigned yet'}</p>
          </div>
          <div>
            <p className="text-gray-500">Language</p>
            <p className="font-medium">{data.language ? LANGUAGE_LABELS[data.language] || data.language : 'English'}</p>
          </div>
          <div>
            <p className="text-gray-500">Staff Members</p>
            <p className="font-medium">{data.staffCount}</p>
          </div>
        </div>
      </div>

      {/* AI Personality */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">AI Assistant Personality</h2>
        <div className="space-y-3 text-sm">
          <div>
            <p className="text-gray-500">Tone</p>
            <p className="font-medium capitalize">{data.tone || 'Professional'}</p>
          </div>
          {data.greeting && (
            <div>
              <p className="text-gray-500">Greeting</p>
              <p className="font-medium bg-gray-50 p-3 rounded-lg italic">&quot;{data.greeting}&quot;</p>
            </div>
          )}
        </div>
      </div>

      {/* Business Hours */}
      {data.businessHours && Object.keys(data.businessHours).length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Business Hours</h2>
          <div className="space-y-2 text-sm">
            {Object.entries(data.businessHours).map(([day, hours]) => (
              <div key={day} className="flex justify-between">
                <span className="text-gray-500">{DAY_LABELS[day] || day}</span>
                <span className="font-medium">{hours.open} - {hours.close}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Services */}
      {data.services.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Services</h2>
          <div className="space-y-2">
            {data.services.map((service) => (
              <div
                key={service.id}
                className="flex items-center justify-between text-sm p-3 bg-gray-50 rounded-lg"
              >
                <div>
                  <span className="font-medium">{service.name}</span>
                  <span className="text-gray-500 ml-2">({service.duration} min)</span>
                </div>
                <span className="font-semibold">${service.price.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Feedback */}
      {!feedbackSent ? (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Does everything look correct?</h2>
          <p className="text-sm text-gray-500 mb-4">
            Review the setup above and let us know if you are happy with it or need changes.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => handleFeedback(true)}
              className="px-6 py-2.5 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors"
            >
              Looks Good
            </button>
            <button
              onClick={() => handleFeedback(false)}
              className="px-6 py-2.5 bg-white text-gray-700 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition-colors"
            >
              Request Changes
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-green-50 border border-green-200 text-green-700 px-6 py-4 rounded-lg text-center">
          <p className="font-medium">Thank you for your feedback!</p>
          <p className="text-sm mt-1">Our team will follow up with you shortly.</p>
        </div>
      )}
    </div>
  );
}
