'use client';

import React, { useState, ChangeEvent, FormEvent } from 'react';
import { UploadCloud, CheckCircle2, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { getUploadUrl, uploadFileToS3, createIdentity, Identity } from '@/lib/api';
import Link from 'next/link';

type SubmissionStatus = 'idle' | 'requesting_url' | 'uploading_s3' | 'saving_record' | 'success';

export default function IdentityForm() {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [age, setAge] = useState<number | ''>('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [status, setStatus] = useState<SubmissionStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdRecord, setCreatedRecord] = useState<Identity | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setFile(selected);
      setPreviewUrl(URL.createObjectURL(selected));
      setErrorMessage(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!name.trim()) return setErrorMessage('Please enter your full name.');
    if (!address.trim()) return setErrorMessage('Please enter your address.');
    if (age === '' || age <= 0 || age >= 150) {
      return setErrorMessage('Please enter a valid age between 1 and 149.');
    }
    if (!file) return setErrorMessage('Please select a profile image.');

    try {
      // Step 1: Request pre-signed S3 URL from Backend
      setStatus('requesting_url');
      const { uploadUrl, imageKey } = await getUploadUrl(file.name, file.type);

      // Step 2: Upload binary directly from browser to S3
      setStatus('uploading_s3');
      await uploadFileToS3(uploadUrl, file);

      // Step 3: Tell backend to verify S3 upload & insert into RDS
      setStatus('saving_record');
      const record = await createIdentity({
        name: name.trim(),
        address: address.trim(),
        age: Number(age),
        imageKey,
      });

      setCreatedRecord(record);
      setStatus('success');
    } catch (err: any) {
      console.error('Submission failed:', err);
      setErrorMessage(err.message || 'Something went wrong during submission.');
      setStatus('idle');
    }
  };

  const handleReset = () => {
    setName('');
    setAddress('');
    setAge('');
    setFile(null);
    setPreviewUrl(null);
    setCreatedRecord(null);
    setStatus('idle');
    setErrorMessage(null);
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      {status === 'success' && createdRecord ? (
        <div className="p-8 text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto text-emerald-600">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h3 className="text-2xl font-bold text-slate-900">Identity Submitted!</h3>
            <p className="text-slate-600 text-sm max-w-md mx-auto">
              Your profile image was uploaded securely to private Amazon S3 and your details were stored in Amazon RDS PostgreSQL.
            </p>
          </div>

          {createdRecord.imageUrl && (
            <div className="flex justify-center">
              <img
                src={createdRecord.imageUrl}
                alt={createdRecord.name}
                className="w-28 h-28 object-cover rounded-xl border-2 border-emerald-500 shadow-sm"
              />
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/identities"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium transition text-sm"
            >
              View All Identities <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              onClick={handleReset}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition text-sm"
            >
              Submit Another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          {errorMessage && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 text-rose-800 text-sm">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Full Name */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-700">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. John Doe"
              maxLength={100}
              required
              disabled={status !== 'idle'}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm disabled:bg-slate-50 disabled:text-slate-400"
            />
          </div>

          {/* Age */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-700">Age</label>
            <input
              type="number"
              min="1"
              max="149"
              value={age}
              onChange={(e) => setAge(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
              placeholder="e.g. 28"
              required
              disabled={status !== 'idle'}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm disabled:bg-slate-50 disabled:text-slate-400"
            />
          </div>

          {/* Address */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-700">Residential Address</label>
            <textarea
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 123 Innovation Way, Sydney NSW 2000"
              required
              disabled={status !== 'idle'}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm disabled:bg-slate-50 disabled:text-slate-400"
            />
          </div>

          {/* Profile Image File Upload */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-700">Profile Image</label>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <label
                className={`flex-1 w-full flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-xl cursor-pointer transition ${
                  status !== 'idle'
                    ? 'bg-slate-50 border-slate-200 cursor-not-allowed'
                    : 'border-slate-300 hover:border-blue-500 hover:bg-blue-50/50'
                }`}
              >
                <div className="flex flex-col items-center justify-center text-center">
                  <UploadCloud className="w-8 h-8 text-slate-400 mb-2" />
                  <p className="text-sm font-medium text-slate-700">
                    {file ? file.name : 'Click to select photo'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">PNG, JPG, WEBP up to 5MB</p>
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  disabled={status !== 'idle'}
                  className="hidden"
                />
              </label>

              {previewUrl && (
                <div className="relative w-24 h-24 rounded-xl overflow-hidden border border-slate-200 flex-shrink-0 shadow-sm">
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>

          {/* Submit Button with Dynamic Status Text */}
          <button
            type="submit"
            disabled={status !== 'idle'}
            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg font-medium text-sm transition flex items-center justify-center gap-2 shadow-sm"
          >
            {status === 'idle' && 'Submit Identity'}
            {status === 'requesting_url' && (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Requesting secure S3 ticket...
              </>
            )}
            {status === 'uploading_s3' && (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Uploading image to Amazon S3...
              </>
            )}
            {status === 'saving_record' && (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Storing record in PostgreSQL...
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
