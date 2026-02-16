"use client";

import React, { useState, useEffect } from "react";
import { Formik } from "formik";
import * as Yup from "yup";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import api from "@/lib/services/api";
import useDebounce from "@/lib/hooks/useDebounce";

/**COMPONENT */
const LogInForm: React.FC = () => {
  /**VARIABLES */
  /**Login variables */
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const [emailInput, setEmailInput] = useState("");
  /** Status: idle (user typing/empty), checking (api call), found (show password), not_registered (show alert) */
  const [emailStatus, setEmailStatus] = useState<
    "idle" | "checking" | "found" | "not_registered"
  >("idle");

  /** Debounce email input by 800ms to avoid spamming the backend */
  const debouncedEmail = useDebounce(emailInput, 800);

  /**Styling */
  const imageContainerStyle = {
    borderTopRightRadius: "60px",
    borderBottomRightRadius: "60px",
    overflow: "hidden",
  };

  /**
   * Yup validation schema for the login form
   * We use .when() to conditionally make password required only if the email was found.
   */
  const validationSchema = Yup.object().shape({
    email: Yup.string().email("Invalid email").required("Email is required"),
    password: Yup.string().when([], {
      is: () => emailStatus === "found",
      then: (schema) =>
        schema
          .required("Password is required")
          .min(6, "Password must be at least 6 characters"),
      otherwise: (schema) => schema.notRequired(),
    }),
  });

  /**
   * EFFECT: Check Email Existence
   * This runs when the user stops typing for 800ms
   */
  useEffect(() => {
    const checkEmail = async () => {
      /** Basic regex check before hitting API */
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!debouncedEmail || !emailRegex.test(debouncedEmail)) {
        setEmailStatus("idle");
        return;
      }

      setEmailStatus("checking");
      setError(null);

      try {
        const response = await api.post("/auth/check-email", {
          email: debouncedEmail,
        });

        if (response.data.exists) {
          setEmailStatus("found");
        } else {
          setEmailStatus("not_registered");
        }
      } catch (err) {
        console.error("API Check Error", err);
        /** If API fails, we default to showing the password field so user isn't stuck
         * or you could show a "Network Error". defaulting to 'found' allows attempt. */
        setEmailStatus("found");
      }
    };

    checkEmail();
  }, [debouncedEmail]);

  /**FUNCTIONS */
  /**Function to handle login */
  const handleLogin = async ({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) => {
    /**Import supabase client */
    const supabase = createClient();
    setError(null);
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      /**Throw error if exists */
      if (error) throw error;

      /**Return data if session exists */
      if (data.session) {
        /**navigate to app */
        router.push("/tasks");
        return data;
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  // const handleGoogleSignIn = async () => {
  //   try {
  //     await signInWithGoogle();
  //   } catch (error) {
  //     setError(error instanceof Error ? error.message : "An error occurred");
  //   }
  // };

  /**TEMPLATE */
  return (
    <div className="flex min-h-screen bg-white">
      <div
        className="hidden lg:block lg:w-1/2 relative"
        style={imageContainerStyle}
      >
        <div
          className="h-full bg-cover bg-center shadow-2xl"
          style={{
            backgroundImage:
              "url('https://res.cloudinary.com/dekilw4yx/image/upload/v1764591087/pasted_file_pnofrk.png')",
          }}
          aria-hidden="true"
        ></div>
      </div>

      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-white shadow-lg lg:shadow-none">
        <div className="max-w-md w-full p-6">
          <h1 className="text-4xl font-bold mb-8">
            <span className="text-black">Welcome </span>{" "}
            <span className="text-green-500">Back</span>
          </h1>

          {/* SIGNIN FORM with Formik */}
          <Formik
            /** Allows form to update when we change emailInput state externally */
            enableReinitialize
            initialValues={{ email: emailInput, password: "" }}
            validationSchema={validationSchema}
            onSubmit={async (values, { setSubmitting, resetForm }) => {
              /** Prevent submission if email isn't found */
              if (emailStatus !== "found") return;

              /**Sign in with api */
              const data = await handleLogin(values);
              setSubmitting(false);
              /**Reset form after submit */
              if (data) {
                resetForm();
              }
            }}
          >
            {({
              values,
              errors,
              touched,
              isValid,
              isSubmitting,
              handleChange,
              handleBlur,
              handleSubmit,
            }) => (
              <form className="space-y-6" onSubmit={handleSubmit}>
                {/* EMAIL INPUT */}
                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-gray-700"
                  >
                    Email
                  </label>
                  <div
                    className={`rounded-md border relative ${
                      errors.email && touched.email
                        ? "border-red-500"
                        : "border-gray-300"
                    }`}
                  >
                    <input
                      type="email"
                      id="email"
                      name="email"
                      /** We hook into the change event to update our local state for debouncing */
                      value={values.email}
                      onChange={(e) => {
                        handleChange(e);
                        setEmailInput(e.target.value); /** Update Local State */
                        /** If user types, reset status unless they were just checking */
                        if (emailStatus !== "checking") setEmailStatus("idle");
                      }}
                      onBlur={handleBlur("email")}
                      className="w-full px-4 py-2 focus:outline-none focus:ring-2 focus:ring-green-500 focus:rounded-md placeholder-gray-400"
                      placeholder="Email"
                    />
                    {/* Loading Indicator inside input */}
                    {emailStatus === "checking" && (
                      <span className="absolute right-3 top-2 text-sm text-gray-400">
                        Checking...
                      </span>
                    )}
                  </div>
                  {/* ERROR BLOCK */}
                  {errors.email && touched.email && (
                    <p className="mt-1 text-xs text-red-500">{errors.email}</p>
                  )}
                </div>

                {/* SCENARIO 1: EMAIL NOT REGISTERED */}
                {emailStatus === "not_registered" && (
                  <div className="rounded-md bg-red-50 p-4 border border-red-200">
                    <div className="flex">
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-red-800">
                          Email not registered
                        </h3>
                        <div className="mt-2 text-sm text-red-700">
                          <p>
                            This email address is not registered in our system.
                            Please register first to continue.
                          </p>
                        </div>
                        <div className="flex justify-center mt-4">
                          <button
                            type="button"
                            onClick={() => router.push("/signup")}
                            className="w-full text-center py-2 px-4inline-flex items-center rounded-md bg-green-500 px-3 py-2 text-sm font-medium text-red-800 hover:bg-green-600 focus:z-10 focus:ring-2 focus:ring-green-500 focus:ring-offset"
                          >
                            Go to Sign Up
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SCENARIO 2: EMAIL FOUND (SHOW PASSWORD & LOGIN) */}
                {emailStatus === "found" && (
                  <div className="animate-in fade-in slide-in-from-top-4 duration-500 space-y-6">
                    {/* PASSWORD */}
                    <div>
                      <label
                        htmlFor="password"
                        className="block text-sm font-medium text-gray-700"
                      >
                        Password
                      </label>
                      <div
                        className={`rounded-md border ${
                          errors.password && touched.password
                            ? "border-red-500"
                            : "border-gray-300"
                        }`}
                      >
                        <input
                          type="password"
                          id="password"
                          name="password"
                          value={values.password}
                          onChange={handleChange("password")}
                          onBlur={handleBlur("password")}
                          className="w-full px-4 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 placeholder-gray-400"
                          placeholder="Password"
                        />
                      </div>
                      {/* ERROR BLOCK */}
                      {errors.password && touched.password && (
                        <p className="mt-1 text-xs text-red-500">
                          {errors.password}
                        </p>
                      )}
                    </div>

                    {/* FORGOT PASSWORD */}
                    <div className="flex justify-begin">
                      <Link
                        href="/forgot-password"
                        className="text-sm text-green-500 hover:text-green-600 transition duration-150"
                      >
                        Forgot your password?
                      </Link>
                    </div>

                    {/* SUBMIT BUTTON */}
                    <div className="flex justify-center pt-2">
                      <button
                        type="submit"
                        disabled={!isValid || loading || isSubmitting}
                        className={`w-full py-2 px-4 border border-transparent rounded-md shadow-md text-sm font-medium text-white bg-green-500 hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition duration-150 cursor-pointer disabled:bg-green-300 disabled:cursor-not-allowed`}
                      >
                        {isSubmitting ? "Signing In..." : "Login"}
                      </button>
                    </div>

                    {/* OR */}
                    {/* <div className="flex items-center justify-center mt-4 mb-4">
                  <span className="border-b w-1/5 lg:w-1/4"></span>
                  <span className="text-xs text-gray-500 mx-2">OR</span>
                  <span className="border-b w-1/5 lg:w-1/4"></span>
                </div> */}

                    {/* GOOGLE SIGN IN BUTTON */}
                    {/* <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="w-full flex items-center justify-center py-2.5 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-green-100 hover:border-green-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition duration-150 cursor-pointer"
                  >                    
                    <img
                      className="w-4 h-4 mr-3"
                      src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                      alt="Google sign-in"
                    />
                    Sign in with Google
                  </button>
                </div> */}

                    {/* SIGNUP LINK */}
                    <p className="mt-6 text-center text-sm text-gray-600">
                      Don't have an account?{" "}
                      <Link
                        href="/signup"
                        className="font-medium text-green-500 hover:text-green-600 transition duration-150"
                      >
                        Sign up
                      </Link>
                    </p>
                  </div>
                )}
              </form>
            )}
          </Formik>

          {/* GLOBAL ERROR BLOCK */}
          {error && (
            <p className="mt-4 text-center text-sm text-red-500">{error}</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default LogInForm;
