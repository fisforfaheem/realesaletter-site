function setSignupSession(data) {
  return new Promise(function (resolve, reject) {
    $.post(basePath + 'set-local-session', data).done(function (data) {
      // console.log('SET LOCAL SESSION response ---> NEWW', data);
      if (data == 1) {
        localStorage.setItem('sessionSet', '1');
        resolve('session set');
      } else if (data == 2) {
        reject('incomplete data');
      } else {
        reject('invalid request');
      }
    });
  });
}

// phone
$('#r_phone').intlTelInput({
  allowDropdown: true,
  autoHideDialCode: false,
  dropdownContainer: null,
  placeholderNumberType: 'MOBILE',
  // separateDialCode: true,
});
var code = '+1';
var phoneIn = document.getElementById('r_phone');
phoneIn.addEventListener('countrychange', function () {
  countryChangedFun();
});
function countryChangedFun() {
  country = $('#register_form .iti__selected-flag').attr('title');
  code = country.split(':');
  code = code[1];
  if ($('#r_phone').val() != code) {
    $('#r_phone').val(`${code}`);
  }
  $('#r_phone').mask(`${code} (999) 999-9999`);
}

$(document).ready(function () {
  // $("#r_phone").val(`${code} `);
  $('#r_phone').mask(`${code} (999) 999-9999`, {
    placeholder: ``,
    onincomplete: function () {
      $(this).val('');
    },
  });

  generateOTPInputs();
  initializeOTPValidation();
});
$('#r_phone').keyup(function (e) {
  if (e.keyCode == 8) {
    if ($('#r_phone').val().length < 22) {
      $('#r_phone').mask(`${code} (999) 999-9999`);
    }
  } else {
    $('#r_phone').mask(`${code} (999) 999-9999`);
  }
  if ($('#r_phone').val().length < code.length + 1) {
    $('#r_phone').val(`${code}`);
  }
});
$('#r_phone').focus(function () {
  $('label[for="r_phone"]').addClass('focused');
  // if(page == 'signup'){
  //   $("#r_phone").mask(`${code} (999) 999-9999`);
  // } else {
  //   $("#r_phone").mask(`(999) 999-9999`);
  // }
  if (!($(this).val().length > code.length + 1)) {
    $('#r_phone').val(`${code} `);
  }
});
$('#r_phone').blur(function () {
  if (!($(this).val().length > code.length + 1)) {
    $('label[for="r_phone"]').removeClass('focused');
    $('#r_phone').val(``);
  }
});
//   phone end

// style lable
$('.inputGroup input').focus(function () {
  $(this).siblings('label').addClass('focused');
});
$('.inputGroup input').blur(function () {
  if ($(this).val().trim() !== '') {
  } else {
    $(this).siblings('label').removeClass('focused');
  }
});
function passToText(x, y) {
  var pass = $(x).attr('type');
  var pass2 = $(y).attr('type');

  pass == 'password'
    ? $(x).attr('type', 'text')
    : $(x).attr('type', 'password');
  pass2 == 'password'
    ? $(y).attr('type', 'text')
    : $(y).attr('type', 'password');
}
function showOther(tohide, toshow) {
  if (tohide === '#forgetPassForm') {
    $('.authForm').addClass('show');
  }
  if ($('.forgotModal').hasClass('show')) {
    // $('body').css('overflow','')
    $('.forgotModal').removeClass('show');
  }
  // Toggle .h-auto class based on which form is being shown
  if (toshow === '#register_form') {
    $('.formWrap').addClass('h-auto');
  } else {
    $('.formWrap').removeClass('h-auto');
  }
  $(tohide).removeClass('active');
  $(toshow).addClass('active');
}

// auth
$('#r_name').focus();
$('#user_id').focus();
function authUserSession(userAction) {
  // console.log('authUserSession called with:', userAction);
  if (userAction == 'login') {
    if (validateForm(userAction)) {
      $('#loginBtn').attr('type', 'submit');
    }
  } else if (userAction == 'forgetPassword') {
    if (validateForm(userAction)) {
      $('#sendPassBtn').attr('type', 'submit');
    }
  } else {
    const isValid = validateForm(userAction);
    // console.log('validateForm returned:', isValid);
    if (isValid) {
      console.log("changing to type submit")
      $('#signUpBtn').attr('type', 'submit');
    } else {
      console.log("NOT changing to type submit - validation failed")
      $('#signUpBtn').attr('type', 'button');
    }
  }
}

// validation
function validateForm(formValidate) {
  if (formValidate == 'signupfromAssessment') {
    console.log('check');
    let isNameValid = $('#userName').val().trim();
    let isEmailValid = checkLiEmail('#userEmail');
    let isPhoneValid = checkSuPhone('#userPhone');
    let isPasswordValid = checkLiPass('#userPassword');
// console.log("isPhoneValid", isPhoneValid)
    if (!isNameValid) addInvalid('#userName');
    if (!isEmailValid) addInvalid('#userEmail');
    if (!isPhoneValid) {
      addInvalid('#userPhone');
      setTimeout(() => {
        $('.inputGroupAssessmentForm.phone').css('animation', 'none');
      }, 700);
    }
    if (!isPasswordValid) addInvalid('#userPassword');

    focusError();
    return isNameValid && isEmailValid && isPhoneValid && isPasswordValid;
  } else if (formValidate == 'login') {
    // login
    const isEmailValid = checkLiEmail('#user_id');
    // const isPasswordValid = checkLiPass('#password');

    if (isEmailValid) {
      return true;
    } else {
      if (!isEmailValid) {
        addInvalid('#user_id');
      }
      // if (!isPasswordValid) {
      //     addInvalid('#password');
      // }
      focusError();

      return false;
    }
  } else if (formValidate == 'forgetPassword') {
    // forgotpassword
    const isRecoveryEmailValid = checkLiEmail('#recovery_email');
    if (isRecoveryEmailValid) {
      return true;
    } else {
      if (!isRecoveryEmailValid) {
        addInvalid('#recovery_email');
      }
      focusError();

      return false;
    }
  } else {
    // signup form
    const isUserNameValid = $('#r_name').val().trim();
    const isUserEmailValid = checkLiEmail('#r_email');
    const isUserPhoneValid = checkSuPhone('#r_phone');
    const isUserPasswordValid = checkLiPass('#account_password');
    const isUserREPasswordValid = checkPassRepeat('#re_account_password');
    const isTermConditionValid = checkTerm('#term_condition');


    if (
      isUserNameValid &&
      isUserEmailValid &&
      isUserPhoneValid &&
      isUserPasswordValid &&
      isUserREPasswordValid &&
      isTermConditionValid
    ) {
      return true;
    } else {
      if (!isUserNameValid) {
        addInvalid('#r_name');
      }
      if (!isUserEmailValid) {
        addInvalid('#r_email');
      }
      if (!isUserPhoneValid) {
        addInvalid('#r_phone');
      }
      if (!isUserPasswordValid) {
        addInvalid('#account_password');
      }
      if (!isUserREPasswordValid) {
        addInvalid('#re_account_password');
      }
      if (!isTermConditionValid) {
        addInvalid('#term_condition');
      }
      focusError();

      return false;
    }
  }
}

// Normalize email to lowercase
function normalizeEmail(email) {
  const normalizedEmail = email.trim().toLowerCase();
  return normalizedEmail;
}

// Validate email
function checkLiEmail(email) {
  const str = normalizeEmail($(email).val());
  const pattern =
    /^([a-z\d!#$%&'*+\-\/=?^_`{|}~]+(\.[a-z\d!#$%&'*+\-\/=?^_`{|}~]+)*|"(([\x01-\x7f]|\\[\x01-\x7f])*)")@([a-z\d\-]+\.)+[a-z]{2,}$/i;

  if (pattern.test(str)) {
    $(email).addClass('valid').removeClass('invalid');
    return true;
  } else {
    $(email).addClass('invalid').removeClass('valid');
    return false;
  }
}
function checkTerm(terms) {
  // Check if the terms checkbox is checked
  if (!$(terms).is(':checked')) {
    $('#successRegisterAlert').addClass('custom-alert-error').show();
    $('#successRegisterAlert').text(
      'Please review the terms & privacy policy to proceed'
    );

    setTimeout(() => {
      $('#successRegisterAlert').slideUp();
    }, 2000);
    // console.log('Checkbox is not checked');
    return false; // Exit the function as terms are not accepted
  } else {
    // console.log('Checkbox is not checked 222');

    $(terms).removeClass('invalid');
    return true; // Terms are accepted
  }
}

// Validate password
function checkLiPass(pass) {
  const str = $(pass).val().trim();

  // Locate the error message container
  const $errorMsg = $(pass).siblings('.errorMsg');

  if (str === '') {
    // If the field is empty, show an error message
    $(pass).addClass('invalid').removeClass('valid');
    $errorMsg.text('Please enter your password.');
    return false;
  } else if (str.length < 8) {
    // Fewer than 8 characters: the inline message says so. Only forms without an
    // inline .errorMsg slot fall back to the popup, so nobody gets both.
    $(pass).addClass('invalid').removeClass('valid');
    $errorMsg.text('Minimum 8 characters required.');
    if (!$errorMsg.length) {
      Swal.fire({
        title: 'Password Too Short',
        text: 'Minimum 8 characters required.',
        icon: 'error',
        confirmButtonText: 'OK',
      });
    }
    return false;
  } else {
    // If the password is valid, clear the error message
    $(pass).addClass('valid').removeClass('invalid');
    $errorMsg.text(''); // Clear the error message
    return true;
  }
}
// Validate repeated password
function checkPassRepeat(pass) {
  const str = $(pass).val().trim();
  const originalPass = $('#account_password').val().trim();

  // Locate the error message container
  const $errorMsg = $(pass).siblings('.errorMsg');

  if (originalPass === '' || originalPass.length < 8) {
    // If the original password is invalid or too short
    $(pass).addClass('invalid').removeClass('valid');
    $errorMsg.text('Please enter a valid password first');
    return false;
  } else if (str === '') {
    // If the repeated password field is empty
    $(pass).addClass('invalid').removeClass('valid');
    $errorMsg.text('Please repeat your password');
    return false;
  } else if (str !== originalPass) {
    // If the repeated password does not match the original
    $(pass).addClass('invalid').removeClass('valid');
    $errorMsg.text('Passwords do not match');
    return false;
  } else {
    // If the repeated password matches the original
    $(pass).addClass('valid').removeClass('invalid');
    $errorMsg.text(''); // Clear the error message
    return true;
  }
}

function checkSuPhone(phone) {
  var phoneNumber = $(phone).val().replace(/^\s+/, '');

  var countryCodeMatch = phoneNumber.match(/^\+\d+/);
  var countryCodeLength = countryCodeMatch ? countryCodeMatch[0].length + 1 : 0;
  var countryCode = countryCodeMatch ? countryCodeMatch[0] : '';

  var extractedPhone = countryCode
    ? phoneNumber.replace(countryCode, '')
    : phoneNumber;

  var expectedPhoneLength = 14;

  let numberLength = phoneNumber.length - countryCodeLength;

  if (phoneNumber != '' && numberLength === expectedPhoneLength) {
   
    $('[for="r_phone"]').removeClass('invalid');
    $(phone).addClass('valid').removeClass('invalid');
    $('#phoneError').removeClass('invalidPhone');
    return true;
  } else {
    $(phone).addClass('invalid').removeClass('valid');
    $('[for="r_phone"]').addClass('invalid');
    $('#phoneError').removeClass('invalidPhone');
    $('#phoneError').addClass('invalidPhone');
    return false;
  }
}
$('#r_phone').keyup(function () {
  $('#phoneError').removeClass('invalidPhone');
  $('[for="r_phone"]').removeClass('invalid');
});
$('#term_condition').change(function () {
  $(this).removeClass('invalid');
});

function focusError() {
  var i = 0;
  $('input.invalid').each(function () {
    if (i) {
      return;
    } else {
      $(this).focus();
      i++;
    }
  });
}
function addInvalid(element) {
  $(element).addClass('invalid');
}
$('input').keyup(function () {
  if ($(this).val() && $(this).hasClass('invalid')) {
    $(this).removeClass('invalid');
  }
});
function showHidePasswordEye(elem, toChange) {
  if ($(toChange).attr('type') == 'password') {
    $(elem).attr('src', 'shared/authModal/images/eye.svg');
    $(toChange).attr('type', 'text');
  } else {
    $(elem).attr('src', 'shared/authModal/images/password-show-eye.svg');
    $(toChange).attr('type', 'password');
  }
}
function closeModal() {
  $('.formWrap').removeClass('h-auto');
  $('.authForm').removeClass('show');
  var activeForm = $('form.active'); // Find the currently active form
  if (activeForm.length) {
    activeForm.removeClass('active'); // Remove 'active' class from the currently active form
  }
  $('#login_form').addClass('active'); // Add 'active' to the login form
  $('.closedIcon').show();
  $('body').css('overflow', '');

  // Reset OTP form
  clearAllOTPInputs();
  $('#verifyOtpBtn').show();
  $('#loaderBtnOTP').hide();
}

// Otp Screen Code

function generateOTPInputs() {
  const otpHTML = `
        <input type="text" class="otp-input" maxlength="1" data-index="0">
        <input type="text" class="otp-input" maxlength="1" data-index="1">
        <input type="text" class="otp-input" maxlength="1" data-index="2">
        <input type="text" class="otp-input" maxlength="1" data-index="3">
    `;
  $('.otpInputGroup').html(otpHTML);
}

function initializeOTPValidation() {
  // Handle input - auto move to next field
  $(document).on('input', '.otp-input', function () {
    let value = $(this).val();
    let index = parseInt($(this).data('index'));

    // Only allow single digit
    if (value.length > 1) {
      $(this).val(value.slice(-1));
      value = $(this).val();
    }

    // Remove invalid class when user starts typing
    $(this).removeClass('invalid valid');

    // Move to next input if current is filled
    if (value.length === 1 && index < 3) {
      $('.otp-input[data-index="' + (index + 1) + '"]').data('auto-focused', true).focus();
    }

    validateAllOtpInputs();
  });

  // Handle keydown - backspace and arrow keys
  $(document).on('keydown', '.otp-input', function (e) {
    let index = parseInt($(this).data('index'));

    if (e.key === 'Backspace') {
      if ($(this).val() === '' && index > 0) {
        // If current input is empty, move to previous and clear it
        let prevInput = $('.otp-input[data-index="' + (index - 1) + '"]');
        prevInput.data('auto-focused', true).focus().val('').removeClass('invalid valid');
      } else if ($(this).val() !== '') {
        // If current input has value, clear it
        $(this).val('').removeClass('invalid valid');
      }
      validateAllOtpInputs();
    }

    // Arrow key navigation
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      $('.otp-input[data-index="' + (index - 1) + '"]').focus();
    }

    if (e.key === 'ArrowRight' && index < 3) {
      e.preventDefault();
      $('.otp-input[data-index="' + (index + 1) + '"]').focus();
    }

    // Handle Delete key
    if (e.key === 'Delete') {
      $(this).val('').removeClass('invalid valid');
      validateAllOtpInputs();
    }
  });

  // Handle keypress - only allow numbers
  $(document).on('keypress', '.otp-input', function (e) {
    if (
      !/[0-9]/.test(e.key) &&
      !['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight'].includes(e.key)
    ) {
      e.preventDefault();
    }
  });

  // Handle paste - smart paste functionality
  $(document).on('paste', '.otp-input', function (e) {
    e.preventDefault();

    let pastedData = e.originalEvent.clipboardData.getData('text');
    let currentIndex = parseInt($(this).data('index'));

    // Remove non-digits
    pastedData = pastedData.replace(/\D/g, '');

    if (pastedData.length === 4) {
      // Fill all inputs with pasted data
      $.each(pastedData.split(''), function (i, digit) {
        $('.otp-input[data-index="' + i + '"]')
          .val(digit)
          .removeClass('invalid valid');
      });

      // Focus last input
      $('.otp-input[data-index="3"]').focus();
    } else if (pastedData.length > 0) {
      // Partial paste from current position
      let remainingInputs = 4 - currentIndex;
      let digitsToFill = Math.min(pastedData.length, remainingInputs);

      for (let i = 0; i < digitsToFill; i++) {
        $('.otp-input[data-index="' + (currentIndex + i) + '"]')
          .val(pastedData[i])
          .removeClass('invalid valid');
      }

      // Focus next empty input or last filled input
      let nextIndex = Math.min(currentIndex + digitsToFill, 3);
      $('.otp-input[data-index="' + nextIndex + '"]').focus();
    }

    validateAllOtpInputs();
  });

  // Handle focus - clear validation state and select text
  $(document).on('focus', '.otp-input', function () {
    $(this).removeClass('invalid valid');
    // Select text only if not programmatically focused
    if (!$(this).data('auto-focused')) {
      this.select();
    }
    $(this).removeData('auto-focused');
  });
}

function validateAllOtpInputs() {
  let isValid = true;

  $('.otp-input').each(function () {
    if ($(this).val().trim() === '') {
      isValid = false;
    }
  });

  return isValid;
}

function markAllOTPInvalid() {
  $('.otp-input').addClass('invalid').removeClass('valid');
}

function markAllOTPValid() {
  $('.otp-input').addClass('valid').removeClass('invalid');
}

function clearAllOTPInputs() {
  $('.otp-input').val('').removeClass('invalid valid');
  $('.otp-input[data-index="0"]').focus();
}

function getOTPValue() {
  let otp = '';
  $('.otp-input').each(function () {
    otp += $(this).val();
  });
  return otp;
}

function goBackSignup(fromModal)
{
 const assessment_form = JSON.parse(localStorage.getItem('assessment_form'));

    $('#siGnUpProcessingBtn').hide();
    $('#signUpBtn').prop('disabled', false);
    $('#signUpBtn').show();
    if (fromModal === 'otp_form') {
      // Reset OTP form
      clearAllOTPInputs();
      $('#verifyOtpBtn').show();
      $('#loaderBtnOTP').hide();
      showOther('#otp_form', '#register_form');
    }
    if (fromModal === 'login_form') {
      showOther('#login_form', '#register_form');
    }
    if (fromModal === 'forgetPassForm') {
      showOther('#forgetPassForm', '#register_form');
    }
}

$(document).on('click', '#verifyOtpBtn', function (e) {
  e.preventDefault();
  const user_rel = JSON.parse(localStorage.getItem('user_rel'));
  const assessmentForm = JSON.parse(
    localStorage.getItem('assessment_form')
  );
  // Validate all inputs first
  if (!validateAllOtpInputs()) {
    markAllOTPInvalid();
    showAlert('Please fill in all OTP fields.', 'error');
    $('.otp-input[data-index="0"]').focus();
    return false;
  }
  // Show loading state
  $(this).hide();
  $('#loaderBtnOTP').show();

  let otp = getOTPValue();
  const data = {
    email: user_rel.email,
    otp: otp,
  };

  // Check if assessment form exists and add additional data
  if (assessmentForm) {
    if (assessmentForm.gender) data.gender = assessmentForm.gender;
    if (assessmentForm.dob) data.dob = assessmentForm.dob;
    if (assessmentForm.state) data.state = assessmentForm.state;
    if (assessmentForm.oid) data.oid = assessmentForm.oid;
  }

  $.ajax({
    url: apiPath + 'api/match-otp',
    type: 'POST',
    data: JSON.stringify(data),
    contentType: 'application/json',
    headers: {
      Accept: 'application/json',
    },
    success: function (response) {
      // console.log(response);
      // Save token to localStorage
      if (response.token) {
        localStorage.setItem('token', response.token);
      }
      // Persist user_id too. The register/OTP path historically only wrote
      // token/user_name/user_rel, never user_id, so setupUserDetails()'s
      // localStorage.getItem('user_id') fallback was always null. login sets it,
      // which is part of why re-login "fixed" things.
      if (response.user && response.user.id) {
        localStorage.setItem('user_id', response.user.id);
      }
      markAllOTPValid();
      showAlert('OTP verified successfully!', 'success');
      const assessmentForm = JSON.parse(
        localStorage.getItem('assessment_form')
      );
      // Establish the SERVER session ($_SESSION['access_token']) BEFORE proceeding.
      // This was previously fire-and-forget, so the flow continued (and the avatar/
      // dashboard menu, which are server-rendered from $_SESSION, plus any full
      // navigation) could race ahead of set-local-session completing. Await it so
      // the server session is in place; still continue on failure so a transient
      // set-local-session error doesn't strand the user mid-flow.
      const afterSessionSet = function () {
        // /results: account was created after plan selection. Apply the chosen plan to
        // the order (now that we have a user), then continue to /review-information.
        if (page === 'results') {
          finishResultsAuthToReview(response.user.id);
          return;
        }
        if (page === 'basic') {
        let sessionId = localStorage.getItem('session_id');
        if (!sessionId) {
          sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
          localStorage.setItem('session_id', sessionId);
        }
        
        $.ajax({
          url: apiPath + 'api/staging-save-or-edit-questionnaire-test',
          type: 'POST',
          data: {
            letter_type: assessmentForm.letter_type,
            step: assessmentForm.currentStep,
            oid: assessmentForm.oid || null,
            session_id: sessionId,
            user_id:response.user.id
          },
          headers: {
            Accept: 'application/json',
          },
          success: function (apiResponse) {
          // Send assessment form data on successful login for basic page
          const assessmentForm = JSON.parse(localStorage.getItem('assessment_form'));
          if (assessmentForm) {
            // Check if currentStep is 0 and currentSection is step0Section
            if (assessmentForm.currentStep === 0 && assessmentForm.currentSection === 'step0Section') {
              // Trigger the transition immediately after login
                transitionSections('step0Section', 'step1Section-1',100, () => {
                  $('#backBtn').show();
                  $('.progressStepsWrapper').show();
                    setInitialProgressBarWidth(5); // Set initial 5% width with 2-second delay animation
                    moveToNextStep(1, 'step1Section-1');
                    $('.authForm').removeClass('show');
                    $('#otp_form').removeClass('active');
                    $('#login_form').addClass('show');

                    // Update header to show dashboard menu instead of login button
                    updateHeaderAfterLogin();

                    // Hide login prompt on pre-evaluation page
                    $('#loginPrompt').hide();
                });

            }
            // Post-signature, processing-bound: the user signed up while on the
            // email-capture screen (step 5). Only this state should proceed to the
            // processing screen -> /results. setupUserDetails() hides the current
            // section itself, so no stacking.
            else if (assessmentForm.currentStep === 5 && assessmentForm.currentSection === 'step4Section-email') {
                    setupUserDetails();

                    // Update header to show dashboard menu instead of login button
                    updateHeaderAfterLogin();

                    // Hide login prompt on pre-evaluation page
                    $('#loginPrompt').hide();
            }
            // Steps 1-4 (before signature): mirror the LOGIN behaviour — just close
            // the modal and STAY on the current step. Do NOT call setupUserDetails()
            // (which would jump to processing/results) and do NOT redirect.
            else {
                    $('.authForm').removeClass('show');
                    $('#otp_form').removeClass('active');
                    $('#login_form').addClass('show');
                    $('body').css('overflow', '');

                    // Update header to show dashboard menu instead of login button
                    updateHeaderAfterLogin();

                    // Hide login prompt on pre-evaluation page
                    $('#loginPrompt').hide();
            }
          }

          },
          error: function (xhr) {
            console.error('Assessment form API error:', xhr.responseText);

            // Check for 400 error with "Order already paid" message
            if (xhr.status === 400) {
              try {
                const response = JSON.parse(xhr.responseText);
                if (response.message === "Order already paid, cannot modify") {
                  Swal.fire({
                    title: 'Order Already Paid',
                    text: 'This order has already been paid and cannot be modified.',
                    icon: 'error',
                    confirmButtonText: 'OK'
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
              confirmButtonText: 'OK'
            });
          },
        });
        } else {
          $('.authForm').removeClass('show');
          $('#otp_form').removeClass('active');
          $('#login_form').addClass('show');
          window.location.href = basePath;
        }
      };

      setSignupSession({
        id: response.user.id,
        email: response.user.email,
        login_session: 1,
        access_token: response.token,
      }).then(afterSessionSet, afterSessionSet);
    },
    error: function (xhr) {
      console.error('API Error:', xhr.responseText);
      showAlert(xhr.responseText, 'error');
      markAllOTPInvalid();
      $('.otp-input[data-index="0"]').focus();
    },
    complete: function () {
      $('#verifyOtpBtn').show();
      $('#loaderBtnOTP').hide();
    },
  });
});

// Show alert messages (OTP step only — the login form's alert is #successSigninAlert)
function showAlert(message, type) {
  if (type === 'success') {
    $('#successOtpAlert').text(message).show();
    $('#errorAlert').hide();
    setTimeout(function () {
      $('#successOtpAlert').hide();
    }, 5000);
  } else {
    $('#errorAlert').text(message).show();
    $('#successOtpAlert').hide();
    setTimeout(function () {
      $('#errorAlert').hide();
    }, 5000);
  }
}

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

}
function startOtpTimer() {
  let timerSeconds = 59;
  $('#timerCode')
    .text(`00:${timerSeconds < 10 ? '0' : ''}${timerSeconds}`)
    .show();
  $('#resendCode').hide();

  const otpInterval = setInterval(function () {
    timerSeconds--;
    $('#timerCode').text(`00:${timerSeconds < 10 ? '0' : ''}${timerSeconds}`); // Use timerCode consistently
    if (timerSeconds <= 0) {
      clearInterval(otpInterval);
      $('#timerCode').hide();
      $('#resendCode').show();
    }
  }, 1000);
}

// Resend OTP functionality
$(document).on('click', '#resendCode', function (e) {
  e.preventDefault();

  const user_rel = JSON.parse(localStorage.getItem('user_rel'));
  if (!user_rel || !user_rel.email) {
    showAlert('Email not found. Please try signing up again.', 'error');
    return;
  }

  const data = {
    email: user_rel.email
  };

  $.ajax({
    url: apiPath + 'api/resend-otp',
    type: 'POST',
    data: JSON.stringify(data),
    contentType: 'application/json',
    headers: {
      Accept: 'application/json',
    },
    success: function (response) {
      // console.log('Resend OTP response:', response);
      showAlert('OTP sent successfully to your email!', 'success');
      startOtpTimer();
      clearAllOTPInputs();
    },
    error: function (xhr) {
      console.error('Resend OTP Error:', xhr.responseText);
      let errorMessage = 'Failed to resend OTP. Please try again.';
      if (xhr.responseJSON && xhr.responseJSON.message) {
        errorMessage = xhr.responseJSON.message;
      } else if (xhr.responseText) {
        errorMessage = xhr.responseText;
      }
      showAlert(errorMessage, 'error');
    }
  });
});
