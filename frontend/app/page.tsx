import IdentityForm from '@/components/IdentityForm';
import { Shield, Lock, HardDrive, Cpu } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="space-y-10">
      {/* Hero Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          Secure AWS Identity Registration
        </h1>
        <p className="text-slate-600 text-base sm:text-lg">
          Upload profile pictures directly to a private Amazon S3 bucket via pre-signed URLs and record verified identity data into Amazon RDS PostgreSQL.
        </p>
      </div>

      {/* Feature Highlights Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto text-left">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <Lock className="w-4 h-4" />
          </div>
          <h3 className="font-semibold text-slate-900 text-sm">Direct-to-S3 Upload</h3>
          <p className="text-xs text-slate-500">
            Browser uploads images straight to S3 via 15-minute pre-signed PUT URLs. No server bottlenecks.
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Shield className="w-4 h-4" />
          </div>
          <h3 className="font-semibold text-slate-900 text-sm">Zero Public S3 Access</h3>
          <p className="text-xs text-slate-500">
            Bucket blocks all public access. Images can only be viewed through temporary pre-signed GET URLs.
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1.5">
          <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
            <HardDrive className="w-4 h-4" />
          </div>
          <h3 className="font-semibold text-slate-900 text-sm">Amazon RDS PostgreSQL</h3>
          <p className="text-xs text-slate-500">
            Form data is verified and saved using SQL-injection proof parameterized queries over SSL.
          </p>
        </div>
      </div>

      {/* Form Card Container */}
      <div className="max-w-xl mx-auto">
        <IdentityForm />
      </div>
    </div>
  );
}
