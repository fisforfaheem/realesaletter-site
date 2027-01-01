import {
  signin,
  setLoginSession,
  register,
  sendOTP,
  logout,
  sendPasswordReset,
  getCurrentUser,
} from './auth.js';

function safeNormalizeEmail(val) {
  if (typeof normalizeEmail === 'function') {
    return normalizeEmail(val);
  }
  return String(val || '').trim().toLowerCase();
}

function saveLocalAssessmentSession(assessmentForm, userId) {
  let sessionId = localStorage.getItem('session_id');
  if (!sessionId) {
    sessionId =
      'session_' +
      Date.now() +
      '_' +
      Math.random().toString(36).substring(2, 11);
    localStorage.setItem('session_id', sessionId);
  }

  const updatedForm = Object.assign({}, assessmentForm, {
    session_id: sessionId,
    user_id: userId,
    updated_at: new Date().toISOString(),
  });
  localStorage.setItem('assessment_form', JSON.stringify(updatedForm));
  return updatedForm;
}

function validateLoginForm() {
  $('#loginBtn').css('display', 'none');
  $('#loginProcessingBtn').css('display', '');

  let data = {
    email: safeNormalizeEmail($('#user_id').val()),
    password: $('#password').val(),
  };

  signin(data)
    .then(function (a) {
      $('#loginBtn').css('display', '');
      $('#loginProcessingBtn').css('display', 'none');

      setFlashLogin(a.message, a.type);

      if (typeof page !== 'undefined' && page == 'basic') {
        if (typeof user_token !== 'undefined') {
          user_token = a.token;
        }
      }

      return setLoginSession({
        id: a.user.id,
        email: a.user.email,
        login_session: 1,
        access_token: a.token,
      }).then(function () {
        return a;
      });
    })
    .then(function (a) {
      const currentPage = typeof page !== 'undefined' ? page : '';

      if (currentPage == 'results') {
        const userId = a.user ? a.user.id : null;
        if (typeof finishResultsAuthToReview === 'function') {
          finishResultsAuthToReview(userId);
        }
        return a;
      }

      if (currentPage == 'basic') {
        const userId = a.user ? a.user.id : null;
        const assessmentForm = JSON.parse(
          localStorage.getItem('assessment_form'),
        );

        if (assessmentForm) {
          saveLocalAssessmentSession(assessmentForm, userId);

          if (
            assessmentForm.currentStep === 0 &&
            assessmentForm.currentSection === 'step0Section'
          ) {
            if (!assessmentForm.letter_type) {
              assessmentForm.letter_type = 'ESA';
              localStorage.setItem(
                'assessment_form',
                JSON.stringify(assessmentForm),
              );
            }

            if (typeof transitionSections === 'function') {
              transitionSections('step0Section', 'step1Section-1', 100, () => {
                $('#backBtn').show();
                $('.progressStepsWrapper').show();
                if (typeof setInitialProgressBarWidth === 'function') {
                  setInitialProgressBarWidth(5);
                }
                if (typeof moveToNextStep === 'function') {
                  moveToNextStep(1, 'step1Section-1');
                }
                $('.authForm').removeClass('show');
                $('#otp_form').removeClass('active');
                $('#login_form').addClass('show');
                $('body').css('overflow', '');
                updateHeaderAfterLogin();
                $('#loginPrompt').hide();
              });
            }
          } else if (
            assessmentForm.currentStep === 5 &&
            assessmentForm.currentSection === 'step5Section'
          ) {
            if (typeof setupUserDetails === 'function') {
              setupUserDetails();
            }
          } else {
            $('.authForm').removeClass('show');
            $('#otp_form').removeClass('active');
            $('#login_form').addClass('show');
            $('body').css('overflow', '');
            updateHeaderAfterLogin();
            $('#loginPrompt').hide();
          }
        } else {
          window.location.href = 'account.html';
        }
      } else {
        window.location.href = 'account.html';
      }
    })
    .catch(function (error) {
      console.error('Login or session setup failed:', error);

      $('#loginBtn').attr('type', 'button');
      $('#loginBtn').css('display', '');
      $('#loginProcessingBtn').css('display', 'none');

      if (error && error.message === 'Please verify your email first.') {
        setFlashLogin(error.message, error.type);

        const userEmail = $('#user_id').val();
        sendOTP({ email: userEmail })
          .then(function () {
            let user_rel = JSON.parse(localStorage.getItem('user_rel')) || {};
            user_rel.email = userEmail;
            localStorage.setItem('user_rel', JSON.stringify(user_rel));

            if (typeof showOther === 'function') {
              showOther('#login_form', '#otp_form');
            }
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
        setFlashLogin(
          (error && error.message) || 'Sign in failed. Please try again.',
          (error && error.type) || 'error',
        );
      }
    });
}

function setFlashLogin(msg, type) {
  const alertElement = $('#successSigninAlert');
  alertElement.css('display', '').html(msg);
  alertElement
    .removeClass('custom-alert-success custom-alert-error')
    .addClass(
      type === 'success' ? 'custom-alert-success' : 'custom-alert-error',
    )
    .show();

  setTimeout(function () {
    alertElement.slideUp();
  }, 3000);
}

function setFlashRegister(msg, type) {
  const alertElement = $('#successRegisterAlert');
  alertElement.css('display', '').html(msg);
  alertElement
    .removeClass('custom-alert-success custom-alert-error')
    .addClass(
      type === 'success' ? 'custom-alert-success' : 'custom-alert-error',
    )
    .show();

  setTimeout(function () {
    alertElement.slideUp();
  }, 3000);
}

if (typeof $ === 'function') {
  $('#login_form_modal').submit(function (a) {
    a.preventDefault();
    $('#register_form input[name=r_email]').prop('disable', true);
    if (typeof validateLoginFormModal === 'function') {
      validateLoginFormModal();
    } else {
      validateLoginForm();
    }
  });

  $('#login_form').submit(function (a) {
    $('#loginBtn').css('display', 'none');
    $('#loginProcessingBtn').css('display', '');
    a.preventDefault();
    validateLoginForm();
  });

  $('#register_form').submit(function (a) {
    const signUpBtn = document.getElementById('signUpBtn');
    if (signUpBtn) signUpBtn.disabled = true;
    a.preventDefault();
    validateRegisterForm();
  });
}

var isInvalidFields = 1;

function isNumberValidate(e) {
  var charCode = e.which ? e.which : event.keyCode;
  if (
    ('Enter' == event.key &&
      ($('#change-user-info-pass-loader').css('display', ''),
      typeof changeUserInfo === 'function' && changeUserInfo()),
    String.fromCharCode(charCode).match(/[^0-9+]/g))
  )
    return false;
}

function validateRegisterForm() {
  if (!$('#term_condition').is(':checked')) {
    if (typeof checkTerm === 'function') {
      checkTerm('#term_condition');
    }
    return false;
  }

  let PhoneValue = $('#r_phone').val() || '';
  var phone = PhoneValue.replace(/^(.*?)( )(.*?)( )(.*)$/, '$1$2$3$5');
  phone = phone.replaceAll('(', '');
  phone = phone.replaceAll(')', '');
  phone = phone.replaceAll('-', '');

  const signUpBtn = document.getElementById('signUpBtn');
  if (signUpBtn) signUpBtn.disabled = true;
  $('#signUpBtn').css('display', 'none');
  $('#siGnUpProcessingBtn').css('display', '');

  let data = {
    email: safeNormalizeEmail($('#r_email').val()),
    name: ($('#r_name').val() || '').trim(),
    password: ($('#account_password').val() || '').trim(),
    password_confirmation: ($('#re_account_password').val() || '').trim(),
    phone: phone,
  };

  register(data)
    .then(function (response) {
      setFlashRegister(response.message, response.type);
      const currentPage = typeof page !== 'undefined' ? page : '';

      if (currentPage == 'basic') {
        const assessmentForm = JSON.parse(
          localStorage.getItem('assessment_form'),
        );
        if (typeof user_token !== 'undefined') {
          user_token = response.token;
        }
        if (assessmentForm) {
          if (!assessmentForm.letter_type) {
            assessmentForm.letter_type = 'ESA';
          }
          saveLocalAssessmentSession(assessmentForm, response.user.id);
        }
        if ($('#otp_form').length) {
          $('#register_form').removeClass('active');
          $('#otp_form').addClass('active');
          if (typeof startOtpTimer === 'function') {
            startOtpTimer();
          }
        } else {
          window.location.href = 'account.html';
        }
      } else {
        window.location.href = 'account.html';
      }
    })
    .catch(function (error) {
      console.error('Registration failed:', error);
      $('#signUpBtn').css('display', 'block').attr('type', 'button');
      $('#siGnUpProcessingBtn').css('display', 'none');
      setFlashRegister(
        (error && error.message) || 'Registration failed. Please try again.',
        (error && error.type) || 'error',
      );
      if (signUpBtn) signUpBtn.disabled = false;
    });
}

function formValidation(fields, rules, pass_match = false, form) {
  var pass_min_length,
    passwords = [];
  let mailformat =
    /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]'\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
  $.each(fields, function (a, c) {
    var b = rules[a];
    $.each(b, function (d, b) {
      if ('required' == b) {
        c.length < 1
          ? addRemoveClass(a, 'error', 'valid')
          : addRemoveClass(a, 'valid', 'error');
      }
      if ('email' == b) {
        c.match(mailformat)
          ? addRemoveClass(a, 'valid', 'error')
          : addRemoveClass(a, 'error', 'valid');
      }
      if (b.min) {
        pass_min_length = b.min;
        c.length < b.min
          ? addRemoveClass(a, 'error', 'valid')
          : addRemoveClass(a, 'valid', 'error');
      }
      if ('same' == b) {
        passwords[a] = c;
      }
    });
  });
  if (pass_match) passwordMatchCheck(passwords, pass_min_length);
  checkInvalidFields();
  if (0 == isInvalidFields) {
    if (form === 'Login') validateLoginForm();
    else if (form === 'Register') validateRegisterForm();
  }
}

function checkInvalidFields() {
  var invalid_counter = 0;
  $('.error').each(function () {
    invalid_counter++;
  });
  isInvalidFields = 0 == invalid_counter ? 0 : 1;
}

function addRemoveClass(field, add, remove) {
  $('#' + field).addClass(add);
  $('#' + field).removeClass(remove);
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
  userprofileInfo = getCurrentUser();
  return userprofileInfo;
}

if (typeof $ === 'function') {
  $('#r_phone').on('keypress', function (a) {
    return isNumberValidate(a);
  });

  $('#forgetPassForm').submit(function (a) {
    a.preventDefault();
    forgotEmail();
  });

  $('#forgetPassLogin').submit(function (a) {
    a.preventDefault();
  });
}

function updateHeaderAfterLogin() {
  const dashboardMenuHTML = `
      <div class="dashboard-menu">
        <a href="account.html" class="dashboardBtn">
          <img src="images/user-profile-icon.svg" width="20" height="20" alt="User profile icon" title="User profile">
        </a>
        <div class="dashboard-list">
          <ul>
            <li>
              <a href="account.html#assessments">Manage Orders</a>
            </li>
            <li>
              <a href="account.html#profile">Manage Profile</a>
            </li>
            <li>
              <a href="account.html#assessments">Download Letter</a>
            </li>
            <li>
              <a href="account.html?action=logout" class="rel-logout-link">Logout</a>
            </li>
          </ul>
        </div>
      </div>
    `;

  $('.loginBtn').replaceWith(dashboardMenuHTML);

  $(document)
    .off('click', '.rel-logout-link')
    .on('click', '.rel-logout-link', function (e) {
      e.preventDefault();
      logout().then(function () {
        window.location.href = 'account.html';
      });
    });
}

function sendPasswordEmail(data) {
  return sendPasswordReset(data);
}

function forgotEmail() {
  $('#sendPasswordToEmailBtn').css('display', 'block');
  $('#sendPassBtn').css('display', 'none');

  var dataToSend = { email: safeNormalizeEmail($('#recovery_email').val()) };
  sendPasswordEmail(dataToSend)
    .then(function (response) {
      $('#nameSpan').html(response.name);
      $('#emailSpan').text(safeNormalizeEmail($('#recovery_email').val()));
      $('#forgetPassForm').removeClass('active');
      $('.forgotModal').addClass('show');
      $('body').css('overflow', 'hidden');
      $('.authForm').removeClass('show');
      $('#sendPasswordToEmailBtn').css('display', 'none');
      $('#sendPassBtn').css('display', 'block');
    })
    .catch((err) => {
      let errorMessage = '';
      const errorFromAPI = err?.errors?.email?.[0];

      if (errorFromAPI) {
        errorMessage = errorFromAPI;
      } else if (err?.message) {
        errorMessage = err.message;
      } else {
        errorMessage = 'An unexpected error occurred.';
      }

      $('#forgeterrorAlert')
        .text(errorMessage)
        .addClass('custom-alert-error')
        .show();

      setTimeout(function () {
        $('#forgeterrorAlert').slideUp();
      }, 3000);

      $('#sendPasswordToEmailBtn').css('display', 'none');
      $('#sendPassBtn').css('display', 'block');
    });
}
