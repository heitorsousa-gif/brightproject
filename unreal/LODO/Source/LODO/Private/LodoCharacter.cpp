#include "LodoCharacter.h"

#include "Animation/AnimInstance.h"
#include "Animation/AnimMontage.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/SpringArmComponent.h"
#include "InputCoreTypes.h"
#include "LodoInteractables.h"
#include "LodoInventoryComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
	FVector Bezier(const FVector& A, const FVector& B, const FVector& C, double T)
	{
		const double U = 1.0 - T;
		return U * U * A + 2.f * U * T * B + T * T * C;
	}

	double Smooth(double T)
	{
		return T * T * (3.0 - 2.0 * T);
	}

	UStaticMeshComponent* MakePart(ACharacter* Owner, const TCHAR* Name, UStaticMesh* Mesh, const FVector& Loc, const FVector& Scale)
	{
		UStaticMeshComponent* C = Owner->CreateDefaultSubobject<UStaticMeshComponent>(Name);
		C->SetupAttachment(Owner->GetCapsuleComponent());
		if (Mesh)
		{
			C->SetStaticMesh(Mesh);
		}
		C->SetRelativeLocation(Loc);
		C->SetRelativeScale3D(Scale);
		C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		C->SetCastShadow(true);
		return C;
	}
}

ALodoCharacter::ALodoCharacter()
{
	PrimaryActorTick.bCanEverTick = true;

	GetCapsuleComponent()->InitCapsuleSize(35.f, 88.f);

	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;

	UCharacterMovementComponent* Move = GetCharacterMovement();
	Move->bOrientRotationToMovement = true;
	Move->RotationRate = FRotator(0.f, 540.f, 0.f);
	Move->MaxWalkSpeed = JogSpeed;
	Move->MaxWalkSpeedCrouched = CrouchSpeed;
	Move->NavAgentProps.bCanCrouch = true;
	Move->SetCrouchedHalfHeight(55.f);
	Move->MaxStepHeight = 45.f;
	Move->JumpZVelocity = 0.f; // sem pulo livre
	Move->AirControl = 0.15f;
	Move->BrakingDecelerationWalking = 2000.f;
	Move->BrakingDecelerationFlying = 1200.f;
	Move->GroundFriction = 8.f;
	Move->MaxFlySpeed = SwimSpeed;

	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(RootComponent);
	CameraBoom->TargetArmLength = CameraDistance;
	CameraBoom->SocketOffset = ShoulderOffset;
	CameraBoom->bUsePawnControlRotation = true;
	CameraBoom->bEnableCameraLag = true;
	CameraBoom->CameraLagSpeed = 14.f;
	CameraBoom->ProbeSize = 12.f;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;
	FollowCamera->SetFieldOfView(CameraFOV);

	Inventory = CreateDefaultSubobject<ULodoInventoryComponent>(TEXT("Inventory"));

	GetMesh()->SetRelativeLocationAndRotation(FVector(0.f, 0.f, -88.f), FRotator(0.f, -90.f, 0.f));

	// boneco provisório: corpo, cabeça e boné (Tião), visível só sem malha esquelética
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cyl(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Sph(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
	PlaceholderBody = MakePart(this, TEXT("PlaceholderBody"), Cyl.Object, FVector(0.f, 0.f, -25.f), FVector(0.55f, 0.42f, 1.25f));
	PlaceholderHead = MakePart(this, TEXT("PlaceholderHead"), Sph.Object, FVector(0.f, 0.f, 55.f), FVector(0.26f, 0.24f, 0.29f));
	PlaceholderCap = MakePart(this, TEXT("PlaceholderCap"), Cyl.Object, FVector(0.f, 0.f, 67.f), FVector(0.27f, 0.27f, 0.09f));
	PlaceholderVisor = MakePart(this, TEXT("PlaceholderVisor"), Cube.Object, FVector(17.f, 0.f, 63.f), FVector(0.16f, 0.2f, 0.015f));
}

void ALodoCharacter::BeginPlay()
{
	Super::BeginPlay();
	StartTransform = GetActorTransform();
	TryLoadDefaultMesh();

	const bool bHasMesh = GetMesh()->GetSkeletalMeshAsset() != nullptr;
	for (UStaticMeshComponent* P : { PlaceholderBody.Get(), PlaceholderHead.Get(), PlaceholderCap.Get(), PlaceholderVisor.Get() })
	{
		P->SetVisibility(!bHasMesh);
		P->SetHiddenInGame(bHasMesh);
		if (!bHasMesh)
		{
			// cores da ficha do Tião: camisa xadrez marrom, pele morena, boné bege
			if (UMaterialInterface* Base = P->GetMaterial(0))
			{
				UMaterialInstanceDynamic* M = UMaterialInstanceDynamic::Create(Base, this);
				const FLinearColor Col = P == PlaceholderBody ? FLinearColor(0.35f, 0.22f, 0.12f)
					: P == PlaceholderHead ? FLinearColor(0.32f, 0.17f, 0.09f)
					: FLinearColor(0.62f, 0.55f, 0.4f);
				M->SetVectorParameterValue(TEXT("Color"), Col);
				P->SetMaterial(0, M);
			}
		}
	}

	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		PC->SetInputMode(FInputModeGameOnly());
		PC->bShowMouseCursor = false;
	}
	PushFeed(TEXT("H mostra/esconde os controles"));
}

void ALodoCharacter::TryLoadDefaultMesh()
{
	if (GetMesh()->GetSkeletalMeshAsset())
	{
		return;
	}
	// Manny do template Third Person, se existir no projeto
	static const TCHAR* MeshPaths[] = {
		TEXT("/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple.SKM_Manny_Simple"),
		TEXT("/Game/Characters/Mannequins/Meshes/SKM_Manny.SKM_Manny"),
	};
	static const TCHAR* AnimPaths[] = {
		TEXT("/Game/Characters/Mannequins/Anims/Unarmed/ABP_Unarmed.ABP_Unarmed_C"),
		TEXT("/Game/Characters/Mannequins/Animations/ABP_Manny.ABP_Manny_C"),
	};
	for (const TCHAR* Path : MeshPaths)
	{
		if (USkeletalMesh* SM = LoadObject<USkeletalMesh>(nullptr, Path, nullptr, LOAD_NoWarn | LOAD_Quiet))
		{
			GetMesh()->SetSkeletalMeshAsset(SM);
			break;
		}
	}
	if (!GetMesh()->GetSkeletalMeshAsset())
	{
		return;
	}
	for (const TCHAR* Path : AnimPaths)
	{
		if (UClass* Anim = LoadClass<UAnimInstance>(nullptr, Path, nullptr, LOAD_NoWarn | LOAD_Quiet))
		{
			GetMesh()->SetAnimInstanceClass(Anim);
			break;
		}
	}
}

// ---------------------------------------------------------------------------

void ALodoCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	bConsumedInteractKey = false;

	HandleInput(DeltaSeconds);
	UpdateWater(DeltaSeconds);
	if (IsBusy())
	{
		UpdateAction(DeltaSeconds);
		Context = FLodoContext();
	}
	else
	{
		UpdateContext();
	}
	UpdateInteraction(DeltaSeconds);
	UpdateCamera(DeltaSeconds);

	for (FLodoFeedLine& L : Feed)
	{
		L.Age += DeltaSeconds;
	}
	Feed.RemoveAll([](const FLodoFeedLine& L) { return L.Age > 4.f; });
}

void ALodoCharacter::PushFeed(const FString& Text)
{
	Feed.Add(FLodoFeedLine{ Text, 0.f });
	if (Feed.Num() > 6)
	{
		Feed.RemoveAt(0);
	}
}

void ALodoCharacter::OpenReadable(ALodoReadable* Readable)
{
	Reading = Readable;
}

FVector ALodoCharacter::FeetLocation() const
{
	return GetActorLocation() - FVector(0.f, 0.f, GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
}

// ---------------------------------------------------------------------------

void ALodoCharacter::HandleInput(float Dt)
{
	APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC)
	{
		return;
	}
	UCharacterMovementComponent* Move = GetCharacterMovement();

	// lendo um bilhete: E, Espaço ou Esc fecham
	if (Reading)
	{
		if (PC->WasInputKeyJustPressed(EKeys::E) || PC->WasInputKeyJustPressed(EKeys::SpaceBar) || PC->WasInputKeyJustPressed(EKeys::Escape))
		{
			Reading = nullptr;
			bConsumedInteractKey = true;
		}
		bHasMoveInput = false;
		return;
	}

	// câmera (controle direto da rotação, sem escalas legadas)
	float DX = 0.f, DY = 0.f;
	PC->GetInputMouseDelta(DX, DY);
	FRotator Rot = PC->GetControlRotation();
	Rot.Yaw += DX * MouseSensitivity;
	Rot.Pitch = FMath::Clamp<double>(FRotator::NormalizeAxis(Rot.Pitch + DY * MouseSensitivity), -70.0, 55.0);
	PC->SetControlRotation(Rot);

	// alternâncias
	if (PC->WasInputKeyJustPressed(EKeys::H))
	{
		bShowHelp = !bShowHelp;
	}
	if (PC->WasInputKeyJustPressed(EKeys::V))
	{
		bRightShoulder = !bRightShoulder;
	}
	if (PC->WasInputKeyJustPressed(EKeys::Tab))
	{
		bInventoryOpen = !bInventoryOpen;
	}
	if (PC->WasInputKeyJustPressed(EKeys::BackSpace))
	{
		Action = FActionState();
		bSwimming = false;
		Move->SetMovementMode(MOVE_Walking);
		Move->StopMovementImmediately();
		SetActorTransform(StartTransform, false, nullptr, ETeleportType::TeleportPhysics);
		PushFeed(TEXT("De volta ao início"));
	}
	if (bInventoryOpen)
	{
		const FKey CraftKeys[] = { EKeys::One, EKeys::Two, EKeys::Three, EKeys::Four };
		for (int32 i = 0; i < static_cast<int32>(UE_ARRAY_COUNT(CraftKeys)); ++i)
		{
			if (PC->WasInputKeyJustPressed(CraftKeys[i]) && ULodoInventoryComponent::Recipes().IsValidIndex(i))
			{
				const FString Name = ULodoInventoryComponent::ItemName(ULodoInventoryComponent::Recipes()[i].Result);
				if (Inventory->StartCraft(i))
				{
					PushFeed(FString::Printf(TEXT("Criando %s..."), *Name));
				}
				else
				{
					PushFeed(FString::Printf(TEXT("Faltam materiais para %s"), *Name));
				}
			}
		}
	}

	const bool bBusy = IsBusy();

	// agachar: C alterna, Ctrl segura
	if (PC->WasInputKeyJustPressed(EKeys::C) && !bSwimming)
	{
		bCrouchToggled = !bCrouchToggled;
	}
	const bool bWantCrouch = !bSwimming && (bCrouchToggled || PC->IsInputKeyDown(EKeys::LeftControl));
	if (bWantCrouch && !bIsCrouched && !bBusy)
	{
		Crouch();
	}
	else if (!bWantCrouch && bIsCrouched)
	{
		UnCrouch(); // se houver teto baixo, o movimento mantém agachado até ter espaço
	}

	// mirar
	bAiming = !bBusy && !bSwimming && PC->IsInputKeyDown(EKeys::RightMouseButton);
	bUseControllerRotationYaw = bAiming;
	Move->bOrientRotationToMovement = !bAiming;

	// mover relativo à câmera
	FVector2D In(0.f, 0.f);
	if (PC->IsInputKeyDown(EKeys::W)) In.Y += 1.f;
	if (PC->IsInputKeyDown(EKeys::S)) In.Y -= 1.f;
	if (PC->IsInputKeyDown(EKeys::D)) In.X += 1.f;
	if (PC->IsInputKeyDown(EKeys::A)) In.X -= 1.f;
	bHasMoveInput = !In.IsNearlyZero();

	bSprinting = bHasMoveInput && PC->IsInputKeyDown(EKeys::LeftShift) && !bIsCrouched && !bAiming && !bSwimming;
	float Speed = bAiming ? AimSpeed : (bSprinting ? SprintSpeed : JogSpeed);
	if (bWading)
	{
		Speed *= WadeSpeedFactor;
	}
	Move->MaxWalkSpeed = Speed;
	Move->MaxWalkSpeedCrouched = CrouchSpeed * (bWading ? WadeSpeedFactor : 1.f);
	Move->MaxFlySpeed = SwimSpeed;

	if (bHasMoveInput && !bBusy)
	{
		const FRotator YawRot(0.f, Rot.Yaw, 0.f);
		const FVector Fwd = FRotationMatrix(YawRot).GetUnitAxis(EAxis::X);
		const FVector Right = FRotationMatrix(YawRot).GetUnitAxis(EAxis::Y);
		MoveDir = (Fwd * In.Y + Right * In.X).GetSafeNormal();

		// guarda de borda: quedas altas só com Espaço (pendurar e soltar)
		if (Move->IsMovingOnGround())
		{
			double LandZ = 0.f;
			bool bWater = false;
			const FVector Ahead = FeetLocation() + MoveDir * (GetCapsuleComponent()->GetScaledCapsuleRadius() + 25.f);
			const double Drop = FindLanding(Ahead, LandZ, bWater) ? FeetLocation().Z - LandZ : 100000.f;
			Move->bCanWalkOffLedges = Drop <= EdgeGuardDrop;
			Move->bCanWalkOffLedgesWhenCrouching = Drop <= EdgeGuardDrop;
		}
		AddMovementInput(MoveDir, 1.f);
	}

	// ação contextual
	if (!bBusy && PC->WasInputKeyJustPressed(EKeys::SpaceBar) && Context.Type != ELodoTraversal::None)
	{
		StartAction(Context);
	}
}

void ALodoCharacter::UpdateCamera(float Dt)
{
	const float TargetLen = bAiming ? AimCameraDistance : CameraDistance;
	FVector Offset = bAiming ? AimShoulderOffset : ShoulderOffset;
	if (!bRightShoulder)
	{
		Offset.Y = -Offset.Y;
	}
	if (bSwimming)
	{
		Offset.Z -= 25.f;
	}
	CameraBoom->TargetArmLength = FMath::FInterpTo(CameraBoom->TargetArmLength, TargetLen, Dt, 9.f);
	CameraBoom->SocketOffset = FMath::VInterpTo(CameraBoom->SocketOffset, Offset, Dt, 9.f);
	FollowCamera->SetFieldOfView(FMath::FInterpTo(FollowCamera->FieldOfView, bAiming ? AimFOV : CameraFOV, Dt, 9.f));
}

// ---------------------------------------------------------------------------

ALodoWaterBody* ALodoCharacter::WaterAt(const FVector& P) const
{
	for (TActorIterator<ALodoWaterBody> It(GetWorld()); It; ++It)
	{
		if (It->ContainsXY(P) && P.Z < It->GetSurfaceZ() + 60.f)
		{
			return *It;
		}
	}
	return nullptr;
}

bool ALodoCharacter::TraceDown(const FVector& From, float Distance, FHitResult& Out) const
{
	FCollisionQueryParams Params(SCENE_QUERY_STAT(LodoTraceDown), false, this);
	return GetWorld()->LineTraceSingleByChannel(Out, From, From - FVector(0.f, 0.f, Distance), ECC_Visibility, Params);
}

bool ALodoCharacter::FindLanding(const FVector& At, double& OutZ, bool& bWater) const
{
	FHitResult Hit;
	const bool bFloor = TraceDown(At + FVector(0.f, 0.f, 30.f), 3000.f, Hit);
	const double FloorZ = bFloor ? Hit.ImpactPoint.Z : -1e9;
	bWater = false;
	if (const ALodoWaterBody* W = WaterAt(FVector(At.X, At.Y, FloorZ > -1e8 ? FloorZ : At.Z)))
	{
		const double Surface = W->GetSurfaceZ();
		if (Surface - FloorZ > WadeDepth)
		{
			OutZ = Surface;
			bWater = true;
			return true;
		}
	}
	OutZ = FloorZ;
	return bFloor;
}

bool ALodoCharacter::CapsuleFits(const FVector& FeetPos, bool bCrouched) const
{
	const float R = GetCapsuleComponent()->GetScaledCapsuleRadius();
	const float HalfH = bCrouched ? GetCharacterMovement()->GetCrouchedHalfHeight() : GetDefaultHalfHeight();
	FCollisionQueryParams Params(SCENE_QUERY_STAT(LodoFits), false, this);
	return !GetWorld()->OverlapBlockingTestByChannel(FeetPos + FVector(0.f, 0.f, HalfH + 3.f), FQuat::Identity, ECC_Pawn,
		FCollisionShape::MakeCapsule(R - 2.f, HalfH), Params);
}

void ALodoCharacter::UpdateWater(float Dt)
{
	UCharacterMovementComponent* Move = GetCharacterMovement();
	const FVector Feet = FeetLocation();
	ALodoWaterBody* W = WaterAt(Feet);
	bWading = false;
	if (!W)
	{
		if (bSwimming)
		{
			bSwimming = false;
			Move->SetMovementMode(MOVE_Falling);
		}
		return;
	}
	const double Surface = W->GetSurfaceZ();
	FHitResult Floor;
	const double FloorZ = TraceDown(Feet + FVector(0.f, 0.f, 60.f), 4000.f, Floor) ? Floor.ImpactPoint.Z : Surface - 5000.0;
	const double Depth = Surface - FloorZ;

	if (IsBusy())
	{
		return;
	}
	if (!bSwimming)
	{
		if (Depth > WadeDepth && Feet.Z < Surface - 40.f)
		{
			bSwimming = true;
			bCrouchToggled = false;
			UnCrouch();
			Move->SetMovementMode(MOVE_Flying);
			Move->Velocity.Z = 0.f;
			PushFeed(TEXT("Nadando: devagar e barulhento"));
		}
		else if (Feet.Z < Surface - 10.f)
		{
			bWading = true;
		}
	}
	else
	{
		if (Depth <= WadeDepth - 10.f)
		{
			bSwimming = false;
			Move->SetMovementMode(MOVE_Walking);
			return;
		}
		FVector Loc = GetActorLocation();
		const double TargetZ = Surface - SwimFeetDepth + GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
		Loc.Z = FMath::FInterpTo<double>(Loc.Z, TargetZ, Dt, 6.0);
		SetActorLocation(Loc, true);
		Move->Velocity.Z = 0.f;
	}
}

// ---------------------------------------------------------------------------

void ALodoCharacter::UpdateContext()
{
	Context = FLodoContext();
	if (Reading)
	{
		return;
	}
	UCharacterMovementComponent* Move = GetCharacterMovement();
	const bool bGrounded = Move->IsMovingOnGround();
	if (!bGrounded && !bSwimming)
	{
		return;
	}
	const FVector Feet = FeetLocation();
	const FVector F = (bHasMoveInput ? MoveDir : GetActorForwardVector()).GetSafeNormal2D();
	const float R = GetCapsuleComponent()->GetScaledCapsuleRadius();
	FCollisionQueryParams Params(SCENE_QUERY_STAT(LodoContext), false, this);

	// 1. salto: só em bordas marcadas com giz
	if (bGrounded)
	{
		for (TActorIterator<ALodoJumpMarker> It(GetWorld()); It; ++It)
		{
			const ALodoJumpMarker* M = *It;
			if (!M->Partner)
			{
				continue;
			}
			const FVector D = M->GetActorLocation() - Feet;
			if (D.Size2D() > M->Radius || FMath::Abs(D.Z) > 80.f)
			{
				continue;
			}
			const FVector To = M->Partner->GetActorLocation();
			if (FVector::DotProduct((To - M->GetActorLocation()).GetSafeNormal2D(), F) < 0.55f)
			{
				continue;
			}
			Context.Type = ELodoTraversal::Jump;
			Context.Target = To;
			Context.Mid = (Feet + To) * 0.5f;
			Context.Label = TEXT("Saltar");
			return;
		}
	}

	// 2. parede à frente: escalar ou pular por cima
	const float MaxRise = bSwimming ? MaxClimbFromWater : MaxClimbHeight;
	const float ProbeZ = bSwimming ? SwimFeetDepth + 8.f : MinClimbHeight - 8.f;
	const FVector WallStart = Feet + FVector(0.f, 0.f, ProbeZ);
	FHitResult Wall;
	const bool bWall = GetWorld()->SweepSingleByChannel(Wall, WallStart, WallStart + F * (R + 55.f), FQuat::Identity,
		ECC_Visibility, FCollisionShape::MakeSphere(10.f), Params);
	if (bWall && FMath::Abs(Wall.ImpactNormal.Z) < 0.4f)
	{
		const FVector Probe = Wall.ImpactPoint + F * 30.f;
		FHitResult Top;
		const FVector TopStart(Probe.X, Probe.Y, Feet.Z + MaxRise + 30.f);
		const bool bTop = GetWorld()->LineTraceSingleByChannel(Top, TopStart, FVector(Probe.X, Probe.Y, Feet.Z + 10.f), ECC_Visibility, Params);
		if (bTop && !Top.bStartPenetrating && Top.ImpactNormal.Z > 0.7f)
		{
			const double Rise = Top.ImpactPoint.Z - Feet.Z;
			if (Rise >= MinClimbHeight - 10.f && Rise <= MaxRise)
			{
				if (!bSwimming && Rise <= MaxVaultHeight)
				{
					// fino? o topo não continua 55 cm adiante
					FHitResult Cont;
					const FVector Beyond = Top.ImpactPoint + F * 55.f;
					const bool bContinues = GetWorld()->LineTraceSingleByChannel(Cont, Beyond + FVector(0.f, 0.f, 20.f), Beyond - FVector(0.f, 0.f, 25.f), ECC_Visibility, Params);
					if (!bContinues)
					{
						const FVector LandProbe = Top.ImpactPoint + F * 95.f;
						double LandZ = 0.f;
						bool bW = false;
						if (FindLanding(LandProbe, LandZ, bW) && Top.ImpactPoint.Z - LandZ < Rise + 140.f &&
							(bW || CapsuleFits(FVector(LandProbe.X, LandProbe.Y, LandZ), false)))
						{
							Context.Type = ELodoTraversal::Vault;
							Context.Mid = Top.ImpactPoint;
							Context.Target = FVector(LandProbe.X, LandProbe.Y, LandZ);
							Context.bLandsInWater = bW;
							Context.Label = TEXT("Pular por cima");
							return;
						}
					}
				}
				const FVector Stand(Top.ImpactPoint.X + F.X * 25.f, Top.ImpactPoint.Y + F.Y * 25.f, Top.ImpactPoint.Z);
				if (CapsuleFits(Stand, false) || CapsuleFits(Stand, true))
				{
					Context.Type = ELodoTraversal::Climb;
					Context.Mid = Top.ImpactPoint;
					Context.Target = Stand;
					Context.Label = Rise > 130.f ? TEXT("Escalar") : TEXT("Subir");
					return;
				}
				Context.Hint = TEXT("Sem espaço para subir");
				return;
			}
		}
		if (bHasMoveInput)
		{
			Context.Hint = TEXT("Alto demais");
		}
		return;
	}

	// 3. borda: descer
	if (bGrounded)
	{
		const FVector Edge = Feet + F * (R + 35.f);
		double LandZ = 0.f;
		bool bW = false;
		if (FindLanding(Edge, LandZ, bW))
		{
			const double Drop = Feet.Z - LandZ;
			if (Drop > EdgeGuardDrop)
			{
				if (Drop <= (bW ? MaxWaterDropHeight : MaxDropHeight))
				{
					Context.Type = ELodoTraversal::Drop;
					Context.Mid = Feet + F * (R + 5.f);
					Context.Target = FVector(Edge.X, Edge.Y, LandZ);
					Context.bLandsInWater = bW;
					Context.Label = bW ? TEXT("Descer na água") : TEXT("Descer");
				}
				else
				{
					Context.Hint = TEXT("Alto demais para descer");
				}
			}
		}
		else if (bHasMoveInput)
		{
			Context.Hint = TEXT("Alto demais para descer");
		}
	}
}

// ---------------------------------------------------------------------------

void ALodoCharacter::StartAction(const FLodoContext& Ctx)
{
	UCharacterMovementComponent* Move = GetCharacterMovement();
	Action = FActionState();
	Action.Type = Ctx.Type;
	Action.bLandsInWater = Ctx.bLandsInWater;
	bSwimming = false;
	bCrouchToggled = false;
	UnCrouch();

	Move->StopMovementImmediately();
	Move->SetMovementMode(MOVE_Flying);

	const FVector Feet = FeetLocation();
	const float HalfH = GetDefaultHalfHeight();
	const FVector Start = GetActorLocation();
	const FVector TargetCenter = Ctx.Target + FVector(0.f, 0.f, HalfH + 2.f);
	const FVector F = (Ctx.Target - Feet).GetSafeNormal2D();
	if (!F.IsNearlyZero())
	{
		SetActorRotation(F.Rotation());
	}

	UAnimMontage* Montage = nullptr;
	switch (Ctx.Type)
	{
	case ELodoTraversal::Climb:
	{
		const double Rise = Ctx.Target.Z - Feet.Z;
		Action.Duration = 0.35 + Rise / 100.0 * 0.32;
		Action.P0 = Start;
		Action.P1 = FVector(Start.X, Start.Y, TargetCenter.Z + 20.f) + F * 10.f;
		Action.P2 = TargetCenter;
		Montage = ClimbMontage;
		break;
	}
	case ELodoTraversal::Vault:
		Action.Duration = 0.55f;
		Action.P0 = Start;
		Action.P1 = Ctx.Mid + FVector(0.f, 0.f, HalfH + 30.f);
		Action.P2 = TargetCenter;
		Montage = VaultMontage;
		break;
	case ELodoTraversal::Drop:
		// pendura do lado de fora da borda e solta (o resto é queda normal)
		Action.Duration = 0.4f;
		Action.P0 = Start;
		Action.P2 = FVector(Ctx.Mid.X, Ctx.Mid.Y, Start.Z - 120.f) + F * 25.f;
		Action.P1 = (Action.P0 + Action.P2) * 0.5f + F * 15.f + FVector(0.f, 0.f, 10.f);
		Montage = DropMontage;
		break;
	case ELodoTraversal::Jump:
	{
		const double Dist = FVector::Dist2D(Start, TargetCenter);
		Action.Duration = 0.45 + Dist / 900.0;
		Action.P0 = Start;
		Action.P2 = TargetCenter;
		Action.ArcHeight = 70.0 + Dist * 0.15;
		Montage = JumpMontage;
		break;
	}
	default:
		Action = FActionState();
		Move->SetMovementMode(MOVE_Walking);
		return;
	}

	if (Montage)
	{
		PlayAnimMontage(Montage);
	}
	OnTraversalStarted(Ctx.Type, static_cast<float>(Action.Duration));
}

void ALodoCharacter::UpdateAction(float Dt)
{
	Action.Elapsed += Dt;
	const double T = FMath::Clamp<double>(Action.Elapsed / FMath::Max<double>(Action.Duration, 0.01), 0.0, 1.0);
	FVector Pos;
	if (Action.Type == ELodoTraversal::Jump)
	{
		Pos = FMath::Lerp(Action.P0, Action.P2, T) + FVector(0.0, 0.0, 4.0 * Action.ArcHeight * T * (1.0 - T));
	}
	else
	{
		Pos = Bezier(Action.P0, Action.P1, Action.P2, Smooth(T));
	}
	SetActorLocation(Pos, false, nullptr, ETeleportType::TeleportPhysics);
	if (T >= 1.0)
	{
		FinishAction();
	}
}

void ALodoCharacter::FinishAction()
{
	UCharacterMovementComponent* Move = GetCharacterMovement();
	const ELodoTraversal Type = Action.Type;
	Action = FActionState();
	Move->Velocity = FVector::ZeroVector;
	Move->SetMovementMode(Type == ELodoTraversal::Drop ? MOVE_Falling : MOVE_Walking);
}

// ---------------------------------------------------------------------------

void ALodoCharacter::UpdateInteraction(float Dt)
{
	Focus = nullptr;
	APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC || IsBusy() || bSwimming || Reading)
	{
		HoldProgress = 0.f;
		LastFocus = nullptr;
		return;
	}
	double Best = TNumericLimits<double>::Max();
	for (TActorIterator<ALodoInteractable> It(GetWorld()); It; ++It)
	{
		ALodoInteractable* I = *It;
		if (!I->bEnabled)
		{
			continue;
		}
		const FVector D = I->GetInteractionPoint() - GetActorLocation();
		const double Dist = D.Size();
		if (Dist > I->Radius)
		{
			continue;
		}
		const double Facing = FVector::DotProduct(D.GetSafeNormal2D(), GetActorForwardVector());
		const double Score = Dist * (Facing > 0.f ? 1.f : 2.5f);
		if (Score < Best)
		{
			Best = Score;
			Focus = I;
		}
	}
	if (Focus != LastFocus)
	{
		HoldProgress = 0.f;
		LastFocus = Focus;
	}
	if (!Focus || bConsumedInteractKey)
	{
		HoldProgress = 0.f;
		return;
	}
	if (Focus->HoldTime <= 0.f)
	{
		if (PC->WasInputKeyJustPressed(EKeys::E))
		{
			Focus->Interact(this);
		}
		HoldProgress = 0.f;
		return;
	}
	if (PC->IsInputKeyDown(EKeys::E))
	{
		HoldProgress += Dt / Focus->HoldTime;
		if (HoldProgress >= 1.f)
		{
			Focus->Interact(this);
			HoldProgress = 0.f;
		}
	}
	else
	{
		HoldProgress = 0.f;
	}
}
