import { signin, setLoginSession, register, sendOTP } from './auth.js';

function validateLoginForm() {
  $('#loginBtn').css('display', 'none');
  $('#loginProcessingBtn').css('display', '');

  let data = {
    email: normalizeEmail($('#user_id').val()),
    password: $('#password').val(),
  };

  // console.log('Sending login data:', data); // Debugging

  signin(data)
    .then(function (a) {
      // console.log('Login successful', a);

      $('#loginBtn').css('display', '');
      $('#loginProcessingBtn').css('display', 'none');

      setFlashLogin(a.message, a.type);
      // console.log('tokenSet', a.token);

      if (page == 'basic') {
        user_token = a.token;
      }

      return setLoginSession({
        id: a.user.id,
        email: a.user.email,
        login_session: 1,
        access_token: a.token,
      }).then(function () {
        // Return the original login response to next then()
        return a;
      });
    })
    .then(function (a) {
      // /results: existing user logged in after picking a plan. Apply the chosen plan
      // to the order, then continue to /review-information.
      if (page == 'results') {
        const userId = a.user ? a.user.id : null;
        if (typeof finishResultsAuthToReview === 'function') {
          finishResultsAuthToReview(userId);
        }
        return a;
      }
      if (page == 'basic') {
        // Get user ID from login response
        const userId = a.user ? a.user.id : null;
        // Send assessment form data on successful login for basic page
        const assessmentForm = JSON.parse(
          localStorage.getItem('assessment_form'),
        );
        if (assessmentForm) {
          // Generate or retrieve session_id
          let sessionId = localStorage.getItem('session_id');
          if (!sessionId) {
            sessionId =
              'session_' +
              Date.now() +
              '_' +
              Math.random().toString(36).substr(2, 9);
            localStorage.setItem('session_id', sessionId);
          }

          // Call API to save questionnaire
          $.ajax({
            url: apiPath + 'api/staging-save-or-edit-questionnaire-test',
            type: 'POST',
            data: {
              letter_type: assessmentForm.letter_type,
              step: assessmentForm.currentStep,
              oid: assessmentForm.oid || null,
              session_id: sessionId,
              user_id: userId,
            },
            headers: {
              Accept: 'application/json',
            },
            success: function (apiResponse) {
              // console.log('Assessment form API success on login:', apiResponse);

              // Check if oid is null in response when user had an oid before, redirect to homepage
              if (!assessmentForm.oid && assessmentForm.currentStep > 0) {
                localStorage.removeItem('session_id');
                localStorage.removeItem('assessment_form');
                window.location.href = basePath || '/';
                return;
              }

              // Continue with normal flow based on current step
              if (
                assessmentForm.currentStep === 0 &&
                assessmentForm.currentSection === 'step0Section'
              ) {
                // Check if letter_type exists, if not set ESA as default
                if (!assessmentForm.letter_type) {
                  assessmentForm.letter_type = 'ESA';
                  localStorage.setItem(
                    'assessment_form',
                    JSON.stringify(assessmentForm),
                  );
                }

                // Trigger the transition immediately after login
                transitionSections(
                  'step0Section',
                  'step1Section-1',
                  100,
                  () => {
                    $('#backBtn').show();
                    $('.progressStepsWrapper').show();
                    setInitialProgressBarWidth(5); // Set initial 5% width with 2-second delay animation
                    moveToNextStep(1, 'step1Section-1');
                    $('.authForm').removeClass('show');
                    $('#otp_form').removeClass('active');
                    $('#login_form').addClass('show');

                    // Set ESA as selected service in the UI
                    $('.serviceCard').removeClass('selectedService');
                    $('#ESA').addClass('selectedService');

                    // Remove overflow hidden from body
                    $('body').css('overflow', '');

                    // Update header to show dashboard menu instead of login button
                    updateHeaderAfterLogin();

                    // Hide login prompt on pre-evaluation page
                    $('#loginPrompt').hide();
                  },
                );
              }
              // Check if user is at step 5 (account creation) - navigate to results
              else if (
                assessmentForm.currentStep === 5 &&
                assessmentForm.currentSection === 'step5Section'
              ) {
                setupUserDetails();
              }
              // User is at steps 1-4, just close login modal and stay on current step
              else {
                // Hide auth forms
                $('.authForm').removeClass('show');
                $('#otp_form').removeClass('active');
                $('#login_form').addClass('show');

                // Remove overflow hidden from body
                $('body').css('overflow', '');

                // Update header to show dashboard menu instead of login button
                updateHeaderAfterLogin();

                // Hide login prompt on pre-evaluation page
                $('#loginPrompt').hide();

                // console.log('User logged in successfully, staying at current step:', assessmentForm.currentStep, 'section:', assessmentForm.currentSection);
              }
            },
            error: function (xhr) {
              console.error(
                'Assessment form API error on login:',
                xhr.responseText,
              );

              // Check for 400 error with "Order already paid" message
              if (xhr.status === 400) {
                try {
                  const response = JSON.parse(xhr.responseText);
                  if (
                    response.message === 'Order already paid, cannot modify'
                  ) {
                    Swal.fire({
                      title: 'Order Already Paid',
                      text: 'This order has already been paid and cannot be modified.',
                      icon: 'error',
                      confirmButtonText: 'OK',
                    }).then(() => {
                      // Remove session_id and assessment_form from localStorage
                      localStorage.removeItem('session_id');
                      localStorage.removeItem('assessment_form');
                      // Redirect to homepage
                      window.location.href = basePath || '/';
                    });
                    return;
                  }
                } catch (e) {
                  console.error('Error parsing response:', e);
                }
              }

              // For other errors, still allow user to continue
              Swal.fire({
                icon: 'error',
                title: 'Assessment Error',
                text: 'There was an error processing your assessment. Please try again.',
                confirmButtonText: 'OK',
              });
            },
          });
        }
      } else {
        window.location = basePath; // Redirect on successful login
      }
    })
    .catch(function (error) {
      console.error('Login or session setup failed:', error);

      $('#loginBtn').attr('type', 'button');
      $('#loginBtn').css('display', '');
      $('#loginProcessingBtn').css('display', 'none');

      // Check if it's a 403 error with email verification message
      if (error.message === 'Please verify your email first.') {
        setFlashLogin(error.message, error.type);

        // Send OTP to the user's email
        const userEmail = $('#user_id').val();
        sendOTP({ email: userEmail })
          .then(function (response) {
            // console.log('OTP sent successfully:', response);

            // Store email in assessment form for OTP verification
            let user_rel = JSON.parse(localStorage.getItem('user_rel')) || {};
            user_rel.email = userEmail;
            localStorage.setItem('user_rel', JSON.stringify(user_rel));

            // Navigate to OTP form using showOther function
            showOther('#login_form', '#otp_form');

            // Start OTP timer if not already running
            if (typeof startOtpTimer === 'function') {
              startOtpTimer();
            }
          })
          .catch(function (otpError) {
            console.error('Failed to send OTP:', otpError);
            setFlashLogin(
              'Failed to send verification email. Please try again.',
              'error',
            );
          });
      } else {
        setFlashLogin(error.message, error.type);
      }
    });
}

function setFlashLogin(msg, type) {
  const alertElement = $('#successSigninAlert');

  // Set the message and display the alert
  alertElement.css('display', '').html(msg);

  // Handle class changes based on the type
  alertElement
    .removeClass('custom-alert-success custom-alert-error') // Remove both classes first
    .addClass(
      type === 'success' ? 'custom-alert-success' : 'custom-alert-error',
    ) // Add appropriate class
    .show();

  // Slide up after 3 seconds
  setTimeout(function () {
    alertElement.slideUp();
  }, 3000);
}

function setFlashRegister(msg, type) {
  const alertElement = $('#successRegisterAlert');

  // Set the message and display the alert
  alertElement.css('display', '').html(msg);

  // Handle class changes based on the type
  alertElement
    .removeClass('custom-alert-success custom-alert-error') // Remove both classes first
    .addClass(
      type === 'success' ? 'custom-alert-success' : 'custom-alert-error',
    ) // Add appropriate class
    .show();

  // Slide up after 3 seconds
  setTimeout(function () {
    alertElement.slideUp();
  }, 3000);
}
($('#login_form_modal').submit(function (a) {
  (a.preventDefault(),
    $('#register_form input[name=r_email]').prop('disable', !0),
    validateLoginFormModal());
}),
  $('#login_form').submit(function (a) {
    ($('#loginBtn').css('display', 'none'),
      $('#loginProcessingBtn').css('display', ''),
      a.preventDefault(),
      validateLoginForm());
  }),
  $('#register_form').submit(function (a) {
    ((document.getElementById('signUpBtn').disabled = !0),
      a.preventDefault(),
      validateRegisterForm());
  }));

var isInvalidFields = 1;

function isNumberValidate(e) {
  var charCode = e.which ? e.which : event.keyCode;
  if (
    ('Enter' == event.key &&
      ($('#change-user-info-pass-loader').css('display', ''), changeUserInfo()),
    String.fromCharCode(charCode).match(/[^0-9+]/g))
  )
    return !1;
}

function validateRegisterForm() {
  // Check if terms and conditions are accepted

  if (!$('#term_condition').is(':checked')) {
    checkTerm('#term_condition');
    return false;
  }

  // Process phone number
  let PhoneValue = $('#r_phone').val();
  var phone = PhoneValue.replace(/^(.*?)( )(.*?)( )(.*)$/, '$1$2$3$5');
  phone = phone.replaceAll('(', '');
  phone = phone.replaceAll(')', '');
  phone = phone.replaceAll('-', '');

  // Disable the sign-up button and show processing indicator
  document.getElementById('signUpBtn').disabled = true;
  $('#signUpBtn').css('display', 'none');
  $('#siGnUpProcessingBtn').css('display', '');

  // Prepare registration data
  let data = {
    email: normalizeEmail($('#r_email').val()),
    name: $('#r_name').val().trim(),
    password: $('#account_password').val().trim(),
    password_confirmation: $('#re_account_password').val().trim(),
    phone: phone,
  };

  // Call the register function
  register(data)
    .then(function (response) {
      console.log('response', response);
      setFlashRegister(response.message, response.type);

      if (page == 'basic') {
        console.log('test');
        // Send assessment form data on successful login for basic page
        const assessmentForm = JSON.parse(
          localStorage.getItem('assessment_form'),
        );
        user_token = response.token;
        if (assessmentForm) {
          // Check if currentStep is 0 and currentSection is step0Section

            // Check if letter_type exists, if not set ESA as default
            if (!assessmentForm.letter_type) {
              assessmentForm.letter_type = 'ESA';
              localStorage.setItem(
                'assessment_form',
                JSON.stringify(assessmentForm),
              );
            }

            let sessionId = localStorage.getItem('session_id');
            if (!sessionId) {
              sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substring(2, 11);
              localStorage.setItem('session_id', sessionId);
            }

            // console.log('response', response);
            $.ajax({
              url: apiPath + 'api/staging-save-or-edit-questionnaire-test',
              type: 'POST',
              data: {
                letter_type: assessmentForm.letter_type,
                step: assessmentForm.currentStep,
                oid: assessmentForm.oid || null,
                session_id: sessionId,
                user_id: response.user.id,
              },
              headers: {
                Accept: 'application/json',
              },
              success: function (apiResponse) {
                // Send assessment form data on successful login for basic page

                console.log('Saved user session');
              },
              error: function (xhr) {
                console.error('Assessment form API error:', xhr.responseText);

                // Check for 400 error with "Order already paid" message
                if (xhr.status === 400) {
                  try {
                    const response = JSON.parse(xhr.responseText);
                    if (
                      response.message === 'Order already paid, cannot modify'
                    ) {
                      Swal.fire({
                        title: 'Order Already Paid',
                        text: 'This order has already been paid and cannot be modified.',
                        icon: 'error',
                        confirmButtonText: 'OK',
                      }).then(() => {
                        // Remove session_id and assessment_form from localStorage
                        localStorage.removeItem('session_id');
                        localStorage.removeItem('assessment_form');
                        // Redirect to homepage
                        window.location.href = basePath || '/';
                      });
                      return;
                    }
                  } catch (e) {
                    console.error('Error parsing response:', e);
                  }
                }

                Swal.fire({
                  icon: 'error',
                  title: 'Assessment Error',
                  text: 'There was an error processing your assessment. Please try again.',
                  confirmButtonText: 'OK',
                });
              },
            });

            $('#register_form').removeClass('active');
            $('#otp_form').addClass('active');
            startOtpTimer();
          
        } else {
          // console.log('response', response);
          $('#register_form').removeClass('active');
          $('#otp_form').addClass('active');
          startOtpTimer();

          // setupUserDetails();
        }
      } else {
        // window.location = basePath; // Redirect on successful login
        // console.log("response",response)
        $('#register_form').removeClass('active');
        $('#otp_form').addClass('active');
        startOtpTimer();
      }
    })
    .catch(function (error) {
      console.error('Registration failed:', error);
      $('#signUpBtn').css('display', 'block').attr('type', 'button');
      $('#siGnUpProcessingBtn').css('display', 'none');
      setFlashRegister(error.message, error.type);
      document.getElementById('signUpBtn').disabled = false;
    });
}

function formValidation(fields, rules, pass_match = !1, form) {
  var pass_min_length,
    passwords = [];
  let mailformat =
    /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]'\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
  ($.each(fields, function (a, c) {
    var b = rules[a];
    $.each(b, function (d, b) {
      ('required' == b &&
        (c.length < 1
          ? addRemoveClass(a, 'error', 'valid')
          : addRemoveClass(a, 'valid', 'error')),
        'email' == b &&
          (c.match(mailformat)
            ? addRemoveClass(a, 'valid', 'error')
            : addRemoveClass(a, 'error', 'valid')),
        b.min &&
          ((pass_min_length = b.min),
          c.length < b.min
            ? addRemoveClass(a, 'error', 'valid')
            : addRemoveClass(a, 'valid', 'error')),
        'same' == b && (passwords[a] = c));
    });
  }),
    pass_match && passwordMatchCheck(passwords, pass_min_length),
    checkInvalidFields(),
    0 == isInvalidFields && eval('validate' + form + 'Form()'));
}

function checkInvalidFields() {
  var invalid_counter = 0;
  ($('.error').each(function () {
    invalid_counter++;
  }),
    (isInvalidFields = 0 == invalid_counter ? 0 : 1));
}

function addRemoveClass(field, add, remove) {
  ($('#' + field).addClass(add), $('#' + field).removeClass(remove));
}

function passwordMatchCheck(passwords, pass_min_length = 4) {
  var pass1_key = Object.keys(passwords)[0],
    pass2_key = Object.keys(passwords)[1],
    pass1 = passwords[pass1_key],
    pass2 = passwords[pass2_key];
  pass1 == pass2
    ? pass1.length > pass_min_length - 1 && pass2.length > pass_min_length - 1
      ? (addRemoveClass(pass1_key, 'valid', 'error'),
        addRemoveClass(pass2_key, 'valid', 'error'),
        $('#samePassError').css('display', 'none'),
        $('#samePassError').text(''))
      : (addRemoveClass(pass1_key, 'error', 'valid'),
        addRemoveClass(pass2_key, 'error', 'valid'),
        $('#samePassError').css('display', 'none'),
        $('#samePassError').text(''))
    : (addRemoveClass(pass1_key, 'error', 'valid'),
      addRemoveClass(pass2_key, 'error', 'valid'),
      $('#samePassError').css('display', 'block'),
      $('#samePassError').text('Passwords do not match'));
}
var userprofileInfo;
function getUserInfo() {
  $.ajax({
    url: apiPath + 'api/user',
    type: 'GET',
    headers: {
      Authorization: 'Bearer ' + localStorage.getItem('token'),
    },
    success: function (response) {
      let pageNow = window.location.pathname;
      // console.log('pageNow', pageNow);
    },
    error: function (response) {
      (console.log('Error: ', response), localStorage.removeItem('token'));
    },
  });
}
// Removed duplicate click handler - validation is handled by authUserSession('signup') in HTML onclick
($('#r_phone').on('keypress', function (a) {
  return isNumberValidate(a);
}),
  $('#forgetPassForm').submit(function (a) {
    a.preventDefault();
    forgotEmail();
  }),
  $('#forgetPassLogin').submit(function (a) {
    a.preventDefault();
  }));

// Function to update header after login without page reload
function updateHeaderAfterLogin() {
  // Replace login button with dashboard menu
  const dashboardMenuHTML = `
      <div class="dashboard-menu">
        <a href="javascript:;" class="dashboardBtn">
          <img src="${basePath}images/user-profile-icon.svg" width="20" height="20" alt="User profile icon" title="User profile">
        </a>
        <div class="dashboard-list">
          <ul>
            <li>
              <a href="${basePath}order-history">Manage Orders</a>
            </li>
            <li>
              <a href="${basePath}profile-setting">Manage Profile</a>
            </li>
            <li>
              <a href="${basePath}downloads">Download Letter</a>
            </li>
            <li>
              <a href="${basePath}logout">Logout</a>
            </li>
          </ul>
        </div>
      </div>
    `;

  // Replace the login button with dashboard menu
  $('.loginBtn').replaceWith(dashboardMenuHTML);

  console.log('Header updated after login');
}
function sendPasswordEmail(data) {
  return new Promise(function (resolve, reject) {
    $.ajax({
      url: apiPath + 'api/forgot-password',
      type: 'POST',
      data: JSON.stringify(data),
      contentType: 'application/json',
      headers: {
        Accept: 'application/json',
      },
    })
      .done(function (data) {
        console.log('API response ', data);
        resolve(data);
      })
      .fail(function (jqXHR) {
        console.log('jqXHR::', jqXHR.responseJSON);
        reject(jqXHR.responseJSON);
      });
  });
}
function forgotEmail() {
  $('#sendPasswordToEmailBtn').css('display', 'block');
  $('#sendPassBtn').css('display', 'none');

  var dataToSend = { email: normalizeEmail($('#recovery_email').val()) };
  var checkIfMailSent = sendPasswordEmail(dataToSend);
  checkIfMailSent
    .then(
      // resolved
      function (response) {
        $('#nameSpan').html(response.name);
        $('#emailSpan').text(normalizeEmail($('#recovery_email').val()));
        $('#forgetPassForm').removeClass('active');
        $('.forgotModal').addClass('show');
        $('body').css('overflow', 'hidden');
        $('.authForm').removeClass('show');
        $('#sendPasswordToEmailBtn').css('display', 'none');
        $('#sendPassBtn').css('display', 'block');
        // console.log('Response', response);
      },
    )
    .catch((err) => {
      let errorMessage = '';

      // console.log("Full error:", err);

      const errorFromAPI = err?.errors?.email[0];

      if (errorFromAPI) {
        if (errorFromAPI.toLowerCase().includes('wait before retrying')) {
          errorMessage = 'Please wait before retrying.';
        } else if (errorFromAPI.toLowerCase().includes('not registered')) {
          errorMessage = 'This email is not registered.';
        } else {
          errorMessage = errorFromAPI;
        }
      } else if (err?.responseJSON?.message) {
        errorMessage = err.responseJSON.message;
      } else {
        // console.log('err', err);``
        // console.log('err', err.responseJSON);
        // console.log('err', err.message);
        errorMessage = 'An unexpected error occurred.';
      }

      $('#forgeterrorAlert')
        .text(errorMessage)
        .addClass('custom-alert-error')
        .show();

      setTimeout(function () {
        $('#forgeterrorAlert').slideUp();
      }, 3000);
      // $('#forgeterrorAlert').addClass('custom-alert-error').show();
      // $('#forgeterrorAlert').text('This email is not registered');

      // setTimeout(function(){
      //   $('#forgeterrorAlert').slideUp();

      // },3000);

      $('#sendPasswordToEmailBtn').css('display', 'none');
      $('#sendPassBtn').css('display', 'block');
    });
}
