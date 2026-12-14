'use client';

import { reviewOptions } from '../../lib/review-options';
import { useEffect, useRef, useState } from 'react';

const ratings = [
  { value: 1, label: 'Not good' },
  { value: 2, label: 'Could improve' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Excellent' },
];

function Choices({ title, options, selected, onChange }) {
  return (
    <fieldset className="review-aspects-fieldset">
      <legend>{title} <span>(choose any)</span></legend>
      <div className="review-aspect-options">
        {options.map(label => {
          const checked = selected.includes(label);
          return (
            <button type="button" key={label} aria-pressed={checked}
              className={checked ? 'review-aspect-option selected' : 'review-aspect-option'}
              onClick={() => onChange(checked ? selected.filter(item => item !== label) : [...selected, label])}
            >
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function ReviewAssistant({ businessCategory, reviewServices, publicSlug, reviewUrl, onClose }) {
  const draftRef = useRef(null);
  const [showResult, setShowResult] = useState(false);
  const copyRef = useRef(null);
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  const isGeneratingRef = useRef(false);
  const [rating, setRating] = useState(null);
  const [services, setServices] = useState([]);
  const [experiences, setExperiences] = useState([]);
  const options = reviewOptions(businessCategory, reviewServices, services);
  function changeServices(next) {
    const available = reviewOptions(businessCategory, reviewServices, next).experiences;
    setServices(next);
    setExperiences(previous => previous.filter(label => available.includes(label)));
  }
  const [details, setDetails] = useState('');
  const [consented, setConsented] = useState(false);
  const [draft, setDraft] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copying, setCopying] = useState(false);

  closeRef.current = onClose;
  isGeneratingRef.current = isGenerating;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector('button:not(:disabled)')?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isGeneratingRef.current) {
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;

      const focusable = [...dialogRef.current.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), textarea, a[href]',
      )];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  useEffect(() => {
    dialogRef.current.scrollTop = 0;
    if (showResult) copyRef.current?.focus({ preventScroll: true });
  }, [showResult]);

  const handleGenerate = async (event) => {
    event.preventDefault();
    if (!canGenerate) return;
    setErrorMessage('');
    setDraft('');
    setIsGenerating(true);

    try {
      const response = await fetch('/api/reviews/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consented,
          rating,
          services,
          experiences,
          details,
          slug: publicSlug,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) {
          setErrorMessage('Please add another detail about your experience so we can write a different draft.');
        } else if (response.status === 429) {
          setErrorMessage('You have reached the draft limit. Please wait a few minutes or write directly on Google.');
        } else if (result?.error === 'remove_personal_details') {
          setErrorMessage('Remove any phone numbers, email addresses, or API keys before generating a draft.');
        } else if (response.status === 503) {
          setErrorMessage('Review drafting is not configured yet. You can still write your review directly on Google.');
        } else {
          setErrorMessage('Could not create a draft. Please check your details or write directly on Google.');
        }
        return;
      }
      if (typeof result.draft !== 'string' || !result.draft.trim()) {
        throw new Error('The review draft response was empty.');
      }
      setDraft(result.draft.trim());
      setShowResult(true);
    } catch (error) {
      console.error('Review draft request failed:', error);
      setErrorMessage('Could not create a draft right now. You can still write your review directly on Google.');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyDraft = async () => {
    if (!draft.trim() || copying) return;
    setCopying(true);
    setErrorMessage('');
    try {
      await navigator.clipboard.writeText(draft);
    } catch {
      setCopying(false);
      draftRef.current?.select();
      setErrorMessage('Copy was blocked. Copy the selected text manually, then open Google Reviews.');
      return;
    }
    setCopying(false);
    window.location.assign(reviewUrl);
  };

  const canGenerate = rating !== null
    && services.length > 0
    && (experiences.length > 0 || details.trim().length >= 10)
    && consented
    && !isGenerating;

  return (
    <div
      className="review-assistant-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isGenerating) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="review-assistant-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-assistant-title"
        aria-describedby={showResult ? 'draft-note' : 'review-assistant-description'}
      >
        <div className="review-assistant-header">
          <div>
            <p className="eyebrow">Your experience, your words</p>
            <h2 id="review-assistant-title">{showResult ? 'Your Google review draft' : 'Draft a Google review'}</h2>
          </div>
          <button
            type="button"
            className="review-assistant-close"
            aria-label="Close review assistant"
            onClick={onClose}
            disabled={isGenerating}
          >
            ×
          </button>
        </div>

        {showResult ? (
          <div className="review-draft-result">
            <div className="review-draft-actions">
              <button ref={copyRef} disabled={copying || !draft.trim()} type="button" className="review-generate-button" onClick={copyDraft}>
                {copying ? 'Copying?' : 'Copy & open Google Reviews'}
              </button>
              {errorMessage && <a className="review-google-link" href={reviewUrl}>Open Google Reviews</a>}
            </div>
            {errorMessage && <p className="review-assistant-error" role="alert">{errorMessage}</p>}
            <label htmlFor="review-draft-text">Your editable draft</label>
            <textarea
              ref={draftRef}
              readOnly={copying}
              id="review-draft-text"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
              }}
              maxLength={1200}
              rows={5}
            />
            <p id="draft-note" className="review-assistant-note">Edit your draft before copying. Google Reviews will open so you can paste and post it yourself.</p>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setErrorMessage('');
                setShowResult(false);
              }}
            >
              Back to my selections
            </button>
          </div>
        ) : (
          <>
            <p id="review-assistant-description" className="review-assistant-intro">
              Choose what you used. Pick any highlights that fit, or describe your experience in your own words.
            </p>

            <form onSubmit={handleGenerate}>
              <Choices title="1. Which services did you use?" options={options.services}
                selected={services} onChange={changeServices} />
              {services.length > 0 ? (
                <Choices title="2. What did you like?" options={options.experiences}
                  selected={experiences} onChange={setExperiences} />
              ) : (
                <p className="review-assistant-note">2. Select a service to see its highlights.</p>
              )}
              <fieldset className="review-rating-fieldset">
                <legend>3. Overall rating</legend>
                <div className="review-rating-options">
                  {ratings.map((option) => (
                    <button
                      type="button"
                      className={`review-rating-option${rating === option.value ? ' selected' : ''}`}
                      key={option.value}
                      aria-pressed={rating === option.value}
                      onClick={() => {
                        setRating(option.value);
                        setDraft('');
                      }}
                    >
                      <span>{option.value} ★</span>
                      <small>{option.label}</small>
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="review-details-label">
                Add a real detail <span>{experiences.length ? '(optional)' : '(10+ characters if no experience selected)'}</span>
                <textarea
                  value={details}
                  onChange={(event) => {
                    setDetails(event.target.value);
                    setDraft('');
                  }}
                  maxLength={600}
                  rows={3}
                  placeholder="What happened? Avoid names, phone numbers, or payment details."
                />
                <small>{details.length}/600</small>
              </label>

              <label className="review-consent">
                <input
                  type="checkbox"
                  checked={consented}
                  onChange={(event) => setConsented(event.target.checked)}
                />
                <span>
                  Send my selected services, experience, rating, notes and the business category and city to OpenAI. I will leave out personal and payment details. Single QR stores a draft fingerprint to avoid repeats and a temporary IP hash for rate limits. OpenAI&apos;s API terms apply.
                </span>
              </label>

              {errorMessage && <p className="review-assistant-error" role="alert">{errorMessage}</p>}

              <button className="review-generate-button" type="submit" disabled={!canGenerate}>
                {isGenerating ? 'Creating your draft…' : 'Create my review draft'}
              </button>
            </form>
            <a
              className="review-assistant-direct-link"
              href={reviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
            >
              Skip and write directly on Google
            </a>
          </>
        )}
      </section>
    </div>
  );
}
