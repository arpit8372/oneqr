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

export default function ReviewAssistant({ businessCategory, reviewServices, reviewCity, publicSlug, reviewUrl, onClose }) {
  const reviewAspects = reviewOptions(businessCategory, reviewServices);
  const [includeCity, setIncludeCity] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const copyRef = useRef(null);
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  const isGeneratingRef = useRef(false);
  const [rating, setRating] = useState(null);
  const [aspects, setAspects] = useState([]);
  const [details, setDetails] = useState('');
  const [consented, setConsented] = useState(false);
  const [draft, setDraft] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copied, setCopied] = useState(false);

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

  const toggleAspect = (value) => {
    setAspects((selected) => (
      selected.includes(value)
        ? selected.filter((aspect) => aspect !== value)
        : [...selected, value]
    ));
    setDraft('');
    setCopied(false);
  };

  const handleGenerate = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setDraft('');
    setCopied(false);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/reviews/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consented,
          rating,
          aspects,
          details,
          slug: publicSlug,
          includeCity,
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
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      setErrorMessage('');
    } catch (error) {
      console.error('Review draft copy failed:', error);
      setErrorMessage('Copy was blocked. Select the draft text and copy it manually.');
    }
  };

  const canGenerate = rating !== null
    && (aspects.length > 0 || details.trim().length >= 10)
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
              <button ref={copyRef} disabled={!draft.trim()} type="button" className="review-generate-button" onClick={copyDraft}>
                {copied ? 'Copied' : 'Copy review'}
              </button>
              <a
                className="review-google-link"
                href={reviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
              >
                Open Google Reviews
              </a>
            </div>
            {errorMessage && <p className="review-assistant-error" role="alert">{errorMessage}</p>}
            <label htmlFor="review-draft-text">Your editable draft</label>
            <textarea
              id="review-draft-text"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setCopied(false);
              }}
              maxLength={1200}
              rows={5}
            />
            <p id="draft-note" className="review-assistant-note">Review the text, edit anything that does not match your experience, then paste and submit it yourself on Google.</p>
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
              Pick only the services or details you experienced. The draft will reflect your rating, including things that could be better.
            </p>

            <form onSubmit={handleGenerate}>
              <fieldset className="review-rating-fieldset">
                <legend>How was your experience?</legend>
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
                        setCopied(false);
                      }}
                    >
                      <span>{option.value} ★</span>
                      <small>{option.label}</small>
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="review-aspects-fieldset">
                <legend>What did you experience? <span>(choose any)</span></legend>
                <div className="review-aspect-options">
                  {reviewAspects.map((option) => (
                    <button
                      type="button"
                      className={`review-aspect-option${aspects.includes(option.value) ? ' selected' : ''}`}
                      key={option.value}
                      aria-pressed={aspects.includes(option.value)}
                      onClick={() => toggleAspect(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              {reviewCity && (
                <label className="review-consent">
                  <input type="checkbox" checked={includeCity} onChange={event => setIncludeCity(event.target.checked)} />
                  <span>Mention {reviewCity} in my draft. This location matches my experience.</span>
                </label>
              )}

              <label className="review-details-label">
                Add a real detail <span>(optional)</span>
                <textarea
                  value={details}
                  onChange={(event) => {
                    setDetails(event.target.value);
                    setDraft('');
                    setCopied(false);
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
                  Send my rating, selections, notes, business category and any city I selected to OpenAI. I will leave out personal and payment details. OneQR stores a draft fingerprint to avoid repeats and a temporary IP hash for rate limits. OpenAI&apos;s API terms apply.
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
